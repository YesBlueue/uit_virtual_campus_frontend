"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isAuthApiError, type Session } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import {
  completeStudentOnboarding,
  getCurrentUser,
  type AppRole,
  type CurrentUser,
  type StudentOnboardingRequest,
} from "@/lib/api/me";
import { getSupabaseClient } from "@/lib/auth/supabase";

type SignupInput = StudentOnboardingRequest & {
  email: string;
  password: string;
};

type SignupResult =
  | { status: "complete"; user: CurrentUser }
  | { status: "confirmation_required" };

type AuthContextValue = {
  user: CurrentUser | null;
  session: Session | null;
  loading: boolean;
  bootstrapError: string | null;
  isAuthenticated: boolean;
  /** Browsing without an account ("Use as Guest"): read-only campus pages only. */
  isGuest: boolean;
  enterGuestMode: () => void;
  hasRole: (role: AppRole) => boolean;
  login: (email: string, password: string) => Promise<CurrentUser>;
  signup: (input: SignupInput) => Promise<SignupResult>;
  /** Null means the email is verified but the student details still need filling in. */
  verifyEmailCode: (email: string, code: string) => Promise<CurrentUser | null>;
  resendEmailCode: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshCurrentUser: () => Promise<CurrentUser | null>;
  /** Signed in, but the backend has no campus profile for this account yet. */
  profileMissing: boolean;
  /** Finish sign-up for a signed-in account that has no campus profile. */
  completeProfile: (request: StudentOnboardingRequest) => Promise<CurrentUser>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
// The last campus profile this device loaded. With no connection the app opens
// with it (instead of bouncing to sign-in), so the installed app and the 3D map
// still work offline. Name and roles only shape the UI; the backend still checks
// every request. Removed on sign-out.
const OFFLINE_PROFILE_KEY = "uit.offlineProfile";
const PENDING_STUDENT_ONBOARDING_KEY = "uit.pendingStudentOnboarding";
const GUEST_MODE_KEY = "uit.guestMode";

export type AuthFlowErrorCode =
  | "INVALID_CREDENTIALS"
  | "EMAIL_NOT_CONFIRMED"
  | "CAMPUS_PROFILE_MISSING"
  | "SESSION_FAILED"
  | "NETWORK_OR_SERVER"
  | "SIGNUP_FAILED";

export class AuthFlowError extends Error {
  code: AuthFlowErrorCode;

  constructor(code: AuthFlowErrorCode, message: string) {
    super(message);
    this.name = "AuthFlowError";
    this.code = code;
  }
}

type PendingStudentOnboarding = StudentOnboardingRequest & {
  email: string;
};

function genericProfileError(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    return "Your session could not be verified. Please sign in again.";
  }
  if (error instanceof ApiError && error.status === 404) {
    return "Your authentication account exists, but your campus profile is not configured.";
  }
  return "We could not load your campus profile. Please try again.";
}

function toAuthFlowError(error: unknown): AuthFlowError {
  if (error instanceof AuthFlowError) return error;
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return new AuthFlowError(
        "CAMPUS_PROFILE_MISSING",
        "Your authentication account exists, but your campus profile is not configured.",
      );
    }
    if (error.status === 401) {
      return new AuthFlowError("SESSION_FAILED", "Your session could not be verified. Please sign in again.");
    }
    return new AuthFlowError("NETWORK_OR_SERVER", "We could not reach the campus server. Please try again.");
  }
  return new AuthFlowError("NETWORK_OR_SERVER", "We could not complete the request. Please try again.");
}

/** Plain-language messages for Supabase's email and code errors. */
function emailErrorMessage(error: { code?: string }, fallback: string): string {
  switch (error.code) {
    case "otp_expired":
      return "That code is wrong or has expired. Check it, or ask for a new one.";
    case "over_email_send_rate_limit":
      return "Too many emails were sent just now. Wait a little, then try again.";
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes, then try again.";
    case "email_address_not_authorized":
      return "We can't send email to that address right now. Please contact the campus admin.";
    case "email_address_invalid":
      return "That email address doesn't look right.";
    case "weak_password":
      return "That password is too weak. Please choose a stronger one.";
    case "user_already_exists":
    case "email_exists":
      return "That email already has an account. Try signing in instead.";
    default:
      return fallback;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function savePendingOnboarding(input: PendingStudentOnboarding) {
  sessionStorage.setItem(PENDING_STUDENT_ONBOARDING_KEY, JSON.stringify(input));
}

function readPendingOnboarding(email: string): PendingStudentOnboarding | null {
  const raw = sessionStorage.getItem(PENDING_STUDENT_ONBOARDING_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingStudentOnboarding;
    return normalizeEmail(parsed.email) === normalizeEmail(email) ? parsed : null;
  } catch {
    sessionStorage.removeItem(PENDING_STUDENT_ONBOARDING_KEY);
    return null;
  }
}

function saveOfflineProfile(user: CurrentUser | null) {
  try {
    if (user) localStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(user));
    else localStorage.removeItem(OFFLINE_PROFILE_KEY);
  } catch {
    // Storage full or blocked: offline start-up just won't have a profile.
  }
}

function readOfflineProfile(email?: string): CurrentUser | null {
  try {
    const raw = localStorage.getItem(OFFLINE_PROFILE_KEY);
    const saved = raw ? (JSON.parse(raw) as CurrentUser) : null;
    if (!saved?.userId) return null;
    return !email || normalizeEmail(saved.email) === normalizeEmail(email) ? saved : null;
  } catch {
    return null;
  }
}

/** Signing in (or out) ends guest browsing. */
function leaveGuestMode() {
  localStorage.removeItem(GUEST_MODE_KEY);
}

function clearPendingOnboarding() {
  sessionStorage.removeItem(PENDING_STUDENT_ONBOARDING_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  // Using the saved profile because the campus server couldn't be reached.
  const [offlineUser, setOfflineUser] = useState(false);
  const refreshId = useRef(0);
  // Profile lookups still running. On a full page load, getSession() and the SIGNED_IN
  // event can each start one; the older result is discarded, so loading must stay true
  // until the last one finishes or the route guard briefly sees "signed out".
  const refreshesInFlight = useRef(0);

  const clearAuthState = useCallback(() => {
    setSession(null);
    setUser(null);
    setBootstrapError(null);
    setProfileMissing(false);
  }, []);

  const refreshCurrentUser = useCallback(async (accessToken?: string, email?: string) => {
    const id = ++refreshId.current;
    refreshesInFlight.current += 1;
    try {
      const currentUser = await getCurrentUser(accessToken);
      if (id === refreshId.current) {
        setUser(currentUser);
        setOfflineUser(false);
        setBootstrapError(null);
        setProfileMissing(false);
      }
      return currentUser;
    } catch (error) {
      // No answer at all (offline, or no route to the server), as opposed to an
      // error response: carry on with the saved profile.
      const saved = error instanceof ApiError ? null : readOfflineProfile(email);
      if (saved) {
        if (id === refreshId.current) {
          setUser(saved);
          setOfflineUser(true);
          setBootstrapError(null);
          setProfileMissing(false);
        }
        return saved;
      }
      if (id === refreshId.current) {
        setUser(null);
        setBootstrapError(genericProfileError(error));
        setProfileMissing(error instanceof ApiError && error.status === 404);
      }
      if (error instanceof ApiError && error.status === 401) {
        await getSupabaseClient().auth.signOut();
      }
      return null;
    } finally {
      refreshesInFlight.current -= 1;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let supabase;

    try {
      supabase = getSupabaseClient();
    } catch (error) {
      Promise.resolve().then(() => {
        if (mounted) {
          setBootstrapError(error instanceof Error ? error.message : "Authentication is not configured.");
          setLoading(false);
        }
      });
      return;
    }

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setGuestMode(localStorage.getItem(GUEST_MODE_KEY) === "1");

      if (data.session) {
        await refreshCurrentUser(data.session.access_token, data.session.user.email);
      } else {
        // Offline for over an hour, the sign-in token can't be renewed, so there is
        // no session until the connection is back. Open with the saved profile.
        const saved = navigator.onLine ? null : readOfflineProfile();
        setUser(saved);
        setOfflineUser(!!saved);
      }

      if (mounted && refreshesInFlight.current === 0) setLoading(false);
    });

    // Keep this callback synchronous. Supabase runs it while holding its auth lock
    // (e.g. when a phone returns to the tab and the session is refreshed), so
    // awaiting the slow /api/me call or another auth call here can stall every
    // later auth call, including signInWithPassword, leaving "Signing in…" stuck.
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);

      if (event === "SIGNED_OUT" || !nextSession) {
        // Not a real sign-out: the token just couldn't be renewed with no connection.
        // (Signing out removes the saved profile first.)
        if (!navigator.onLine && readOfflineProfile()) return;
        clearAuthState();
        setLoading(false);
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        setTimeout(async () => {
          if (!mounted) return;
          await refreshCurrentUser(nextSession.access_token, nextSession.user.email);
          if (mounted && refreshesInFlight.current === 0) setLoading(false);
        }, 0);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [clearAuthState, refreshCurrentUser]);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setBootstrapError(null);

    try {
      const normalizedEmail = normalizeEmail(email);
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      // Only a real 4xx answer from Supabase means wrong credentials. A network
      // failure or timeout (common on patchy mobile data) is reported separately.
      if (error && !(isAuthApiError(error) && error.status >= 400 && error.status < 500)) {
        throw new AuthFlowError("NETWORK_OR_SERVER", "We could not reach the sign-in service. Please try again.");
      }
      if (error?.code === "email_not_confirmed") {
        throw new AuthFlowError("EMAIL_NOT_CONFIRMED", "Verify your email to finish signing in.");
      }
      if (error || !data.session) {
        throw new AuthFlowError("INVALID_CREDENTIALS", "Invalid email or password.");
      }

      setSession(data.session);
      let currentUser: CurrentUser;
      try {
        currentUser = await getCurrentUser(data.session.access_token);
      } catch (error) {
        const pending = error instanceof ApiError && error.status === 404
          ? readPendingOnboarding(normalizedEmail)
          : null;
        if (!pending) {
          // Keep the session: the signup page finishes the profile for this account.
          if (error instanceof ApiError && error.status === 404) setProfileMissing(true);
          throw error;
        }
        currentUser = await completeStudentOnboarding(
          {
            fullName: pending.fullName,
            studentNumber: pending.studentNumber,
            academicGroupId: pending.academicGroupId,
            phone: pending.phone,
            electiveCourseOfferingId: pending.electiveCourseOfferingId ?? null,
          },
          data.session.access_token,
        );
        clearPendingOnboarding();
      }
      setUser(currentUser);
      setProfileMissing(false);
      leaveGuestMode();
      return currentUser;
    } catch (error) {
      setUser(null);
      if (error instanceof ApiError) {
        setBootstrapError(genericProfileError(error));
        if (error.status !== 404) await getSupabaseClient().auth.signOut();
      }
      if (error instanceof AuthFlowError && error.code !== "INVALID_CREDENTIALS" && error.code !== "EMAIL_NOT_CONFIRMED") {
        await getSupabaseClient().auth.signOut();
      }
      throw toAuthFlowError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  const signup = useCallback(async (input: SignupInput): Promise<SignupResult> => {
    setLoading(true);
    setBootstrapError(null);

    const normalizedEmail = normalizeEmail(input.email);
    const onboarding = {
      fullName: input.fullName.trim(),
      studentNumber: input.studentNumber.trim(),
      academicGroupId: input.academicGroupId,
      phone: input.phone?.trim() || null,
      electiveCourseOfferingId: input.electiveCourseOfferingId ?? null,
    };

    try {
      const { data, error } = await getSupabaseClient().auth.signUp({
        email: normalizedEmail,
        password: input.password,
        options: {
          data: {
            full_name: onboarding.fullName,
          },
        },
      });

      if (error || !data.user) {
        throw new AuthFlowError(
          "SIGNUP_FAILED",
          emailErrorMessage(error ?? {}, "We could not create your account. Please check your details and try again."),
        );
      }

      if (!data.session) {
        savePendingOnboarding({ email: normalizedEmail, ...onboarding });
        return { status: "confirmation_required" };
      }

      setSession(data.session);
      const currentUser = await completeStudentOnboarding(onboarding, data.session.access_token);
      setUser(currentUser);
      clearPendingOnboarding();
      return { status: "complete", user: currentUser };
    } catch (error) {
      setUser(null);
      if (error instanceof ApiError && error.status === 401) {
        await getSupabaseClient().auth.signOut();
      }
      throw error instanceof AuthFlowError ? error : toAuthFlowError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    const normalizedEmail = normalizeEmail(email);
    setLoading(true);
    setBootstrapError(null);
    // Verifying fires SIGNED_IN, which looks the profile up before it exists. Count
    // this as in flight so pages don't act on that until the profile is saved.
    refreshesInFlight.current += 1;
    try {
      const { data, error } = await getSupabaseClient().auth.verifyOtp({
        email: normalizedEmail,
        token: code,
        type: "email",
      });
      if (error || !data.session) {
        throw new AuthFlowError(
          error && isAuthApiError(error) && error.status < 500 ? "INVALID_CREDENTIALS" : "NETWORK_OR_SERVER",
          emailErrorMessage(error ?? {}, "We could not check the code. Check your connection and try again."),
        );
      }
      setSession(data.session);
      const token = data.session.access_token;
      const pending = readPendingOnboarding(normalizedEmail);
      if (!pending) return await refreshCurrentUser(token);
      try {
        const currentUser = await completeStudentOnboarding(
          {
            fullName: pending.fullName,
            studentNumber: pending.studentNumber,
            academicGroupId: pending.academicGroupId,
            phone: pending.phone,
            electiveCourseOfferingId: pending.electiveCourseOfferingId ?? null,
          },
          token,
        );
        refreshId.current += 1; // drop any lookup that started before the profile existed
        setUser(currentUser);
        setProfileMissing(false);
        setBootstrapError(null);
        clearPendingOnboarding();
        return currentUser;
      } catch {
        // The email is verified and they're signed in; the signup page collects the
        // details again (e.g. the student number is already taken).
        clearPendingOnboarding();
        await refreshCurrentUser(token);
        return null;
      }
    } finally {
      refreshesInFlight.current -= 1;
      setLoading(false);
    }
  }, [refreshCurrentUser]);

  const resendEmailCode = useCallback(async (email: string) => {
    const { error } = await getSupabaseClient().auth.resend({ type: "signup", email: normalizeEmail(email) });
    if (error) {
      throw new AuthFlowError(
        "NETWORK_OR_SERVER",
        emailErrorMessage(error, "We could not send the code. Please try again."),
      );
    }
  }, []);

  const enterGuestMode = useCallback(() => {
    localStorage.setItem(GUEST_MODE_KEY, "1");
    setGuestMode(true);
  }, []);

  // Every way of loading a profile (sign-in, refresh, onboarding) lands here.
  useEffect(() => {
    if (user && !offlineUser) saveOfflineProfile(user);
  }, [offlineUser, user]);

  // Back online after using the saved profile: check the session and load the real profile.
  useEffect(() => {
    if (!offlineUser) return;
    const onOnline = async () => {
      const { data } = await getSupabaseClient().auth.getSession();
      if (data.session) {
        setSession(data.session);
        await refreshCurrentUser(data.session.access_token, data.session.user.email);
      } else {
        setOfflineUser(false);
        clearAuthState(); // The session really ended; the route guard sends them to sign in.
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [clearAuthState, offlineUser, refreshCurrentUser]);

  const logout = useCallback(async () => {
    saveOfflineProfile(null);
    setOfflineUser(false);
    leaveGuestMode();
    setGuestMode(false);
    setLoading(true);
    await getSupabaseClient().auth.signOut();
    clearAuthState();
    setLoading(false);
    router.replace("/login");
  }, [clearAuthState, router]);

  const completeProfile = useCallback(async (request: StudentOnboardingRequest) => {
    const currentUser = await completeStudentOnboarding(request);
    setUser(currentUser);
    setBootstrapError(null);
    setProfileMissing(false);
    clearPendingOnboarding();
    return currentUser;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      bootstrapError,
      isAuthenticated: !!user && (!!session || offlineUser),
      isGuest: guestMode && !(user && (session || offlineUser)),
      enterGuestMode,
      hasRole: (role) => user?.roles.includes(role) ?? false,
      login,
      signup,
      verifyEmailCode,
      resendEmailCode,
      logout,
      refreshCurrentUser,
      profileMissing,
      completeProfile,
    }),
    [bootstrapError, completeProfile, enterGuestMode, guestMode, login, loading, logout, offlineUser, profileMissing, refreshCurrentUser, resendEmailCode, session, signup, user, verifyEmailCode],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return value;
}
