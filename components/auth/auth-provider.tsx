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
  hasRole: (role: AppRole) => boolean;
  login: (email: string, password: string) => Promise<CurrentUser>;
  signup: (input: SignupInput) => Promise<SignupResult>;
  logout: () => Promise<void>;
  refreshCurrentUser: () => Promise<CurrentUser | null>;
  /** Signed in, but the backend has no campus profile for this account yet. */
  profileMissing: boolean;
  /** Finish sign-up for a signed-in account that has no campus profile. */
  completeProfile: (request: StudentOnboardingRequest) => Promise<CurrentUser>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const PENDING_STUDENT_ONBOARDING_KEY = "uit.pendingStudentOnboarding";

export type AuthFlowErrorCode =
  | "INVALID_CREDENTIALS"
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

  const refreshCurrentUser = useCallback(async (accessToken?: string) => {
    const id = ++refreshId.current;
    refreshesInFlight.current += 1;
    try {
      const currentUser = await getCurrentUser(accessToken);
      if (id === refreshId.current) {
        setUser(currentUser);
        setBootstrapError(null);
        setProfileMissing(false);
      }
      return currentUser;
    } catch (error) {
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

      if (data.session) {
        await refreshCurrentUser(data.session.access_token);
      } else {
        setUser(null);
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
        clearAuthState();
        setLoading(false);
        return;
      }

      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") {
        setTimeout(async () => {
          if (!mounted) return;
          await refreshCurrentUser(nextSession.access_token);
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
      return currentUser;
    } catch (error) {
      setUser(null);
      if (error instanceof ApiError) {
        setBootstrapError(genericProfileError(error));
        if (error.status !== 404) await getSupabaseClient().auth.signOut();
      }
      if (error instanceof AuthFlowError && error.code !== "INVALID_CREDENTIALS") {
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
        throw new AuthFlowError("SIGNUP_FAILED", "We could not create your account. Please try again.");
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

  const logout = useCallback(async () => {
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
      isAuthenticated: !!session && !!user,
      hasRole: (role) => user?.roles.includes(role) ?? false,
      login,
      signup,
      logout,
      refreshCurrentUser,
      profileMissing,
      completeProfile,
    }),
    [bootstrapError, completeProfile, login, loading, logout, profileMissing, refreshCurrentUser, session, signup, user],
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
