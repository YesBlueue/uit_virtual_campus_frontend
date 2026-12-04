import { ApiError } from "@/lib/api/client";
import type { CurrentUser } from "@/lib/api/me";
import type { Club, ClubMembershipStatus, MyClub } from "@/lib/types/clubs";

export function canManageClub(user: CurrentUser | null | undefined, club: Club | null | undefined): boolean {
  if (!user || !club) return false;
  return user.roles.includes("ADMIN") || club.leaderId === user.userId;
}

export function formatClubDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export function membershipLabel(status: ClubMembershipStatus | null | undefined): string {
  if (status === "ACTIVE") return "Member";
  if (status === "PENDING") return "Request pending";
  if (status === "REJECTED") return "Request declined";
  if (status === "LEFT") return "Left";
  if (status === "SUSPENDED") return "Suspended";
  return "Not a member";
}

export function membershipForClub(myClubs: MyClub[], clubId: number): MyClub | null {
  return myClubs.find((membership) => membership.clubId === clubId) ?? null;
}

export function cleanClubPayload<T extends Record<string, string>>(payload: T): T {
  return Object.fromEntries(
    Object.entries(payload).map(([key, value]) => [key, value.trim()]),
  ) as T;
}

export function validateClubProfile(input: {
  clubName: string;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  logoUrl?: string | null;
}): string | null {
  if (!input.clubName.trim()) return "Club name is required.";
  if (input.clubName.trim().length > 150) return "Club name must be 150 characters or fewer.";
  if ((input.description?.trim().length ?? 0) > 2000) {
    return "Description must be 2000 characters or fewer.";
  }
  if ((input.contactEmail?.trim().length ?? 0) > 255) {
    return "Contact email must be 255 characters or fewer.";
  }
  if ((input.contactPhone?.trim().length ?? 0) > 50) {
    return "Contact phone must be 50 characters or fewer.";
  }
  if ((input.logoUrl?.trim().length ?? 0) > 1000) return "Logo URL must be 1000 characters or fewer.";
  return null;
}

export function validateGalleryDraft(input: { imageUrl: string; caption?: string | null }): string | null {
  const imageUrl = input.imageUrl.trim();
  if (!imageUrl) return "Image URL is required.";
  if (!/^https?:\/\/.+/i.test(imageUrl)) return "Image URL must start with http:// or https://.";
  if (imageUrl.length > 1000) return "Image URL must be 1000 characters or fewer.";
  if ((input.caption?.trim().length ?? 0) > 500) return "Caption must be 500 characters or fewer.";
  return null;
}

export function clubErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return error.message || "Check the club details and try again.";
    if (error.status === 403) return "You are not allowed to manage this club.";
    if (error.status === 404) {
      const message = error.message.toLowerCase();
      if (message.includes("join request")) return "This join request no longer exists.";
      if (message.includes("club membership")) return "This member is no longer in the club.";
      return "The club or gallery item could not be found.";
    }
    if (error.status === 409) {
      const message = error.message.toLowerCase();
      if (message.includes("already an active member")) return "You are already a member of this club.";
      if (message.includes("already pending")) return "You have already asked to join this club.";
      if (message.includes("already been answered")) return "This request has already been answered.";
      // Answers to the leader's suspend / reinstate actions are already worded for people.
      if (message.includes("cannot be suspended") || message.includes("can be suspended")) return error.message;
      if (message.includes("can be reinstated")) return error.message;
      if (message.includes("suspended")) return "This membership is suspended and cannot be changed here.";
      if (message.includes("leader cannot leave")) return "Club leaders cannot leave the club they manage.";
      if (message.includes("already left")) return "You have already left this club.";
      if (message.includes("club already exists")) return "A club with that name already exists.";
      return "The club request conflicts with the current club state.";
    }
  }

  return "We could not complete the club request. Please try again.";
}

