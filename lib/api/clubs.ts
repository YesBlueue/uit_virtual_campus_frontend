"use client";

import { apiFetch } from "@/lib/api/client";
import type {
  Club,
  ClubCreateRequest,
  ClubGalleryCreateRequest,
  ClubGalleryItem,
  ClubMember,
  ClubMemberManagement,
  ClubUpdateRequest,
  MyClub,
} from "@/lib/types/clubs";

export function getClubs(): Promise<Club[]> {
  return apiFetch<Club[]>("/api/clubs", { method: "GET" });
}

export function getMyClubs(): Promise<MyClub[]> {
  return apiFetch<MyClub[]>("/api/clubs/me", { method: "GET" });
}

export function getClub(clubId: number): Promise<Club> {
  return apiFetch<Club>(`/api/clubs/${clubId}`, { method: "GET" });
}

export function updateClub(clubId: number, request: ClubUpdateRequest): Promise<Club> {
  return apiFetch<Club>(`/api/clubs/${clubId}`, {
    method: "PUT",
    body: { ...request },
  });
}

export function getClubMembers(clubId: number): Promise<ClubMember[]> {
  return apiFetch<ClubMember[]>(`/api/clubs/${clubId}/members`, { method: "GET" });
}

export function getClubManageMembers(clubId: number): Promise<ClubMemberManagement[]> {
  return apiFetch<ClubMemberManagement[]>(`/api/clubs/${clubId}/members/manage`, {
    method: "GET",
  });
}

/** Students waiting for the leader to approve or reject their request to join. */
export function getClubJoinRequests(clubId: number): Promise<ClubMemberManagement[]> {
  return apiFetch<ClubMemberManagement[]>(`/api/clubs/${clubId}/join-requests`, { method: "GET" });
}

export function approveClubJoinRequest(clubId: number, membershipId: number): Promise<ClubMemberManagement> {
  return apiFetch<ClubMemberManagement>(`/api/clubs/${clubId}/join-requests/${membershipId}/approve`, {
    method: "PATCH",
  });
}

export function rejectClubJoinRequest(clubId: number, membershipId: number): Promise<ClubMemberManagement> {
  return apiFetch<ClubMemberManagement>(`/api/clubs/${clubId}/join-requests/${membershipId}/reject`, {
    method: "PATCH",
  });
}

/** Takes an active member out of the club until the leader reinstates them. */
export function suspendClubMember(clubId: number, membershipId: number): Promise<ClubMemberManagement> {
  return apiFetch<ClubMemberManagement>(`/api/clubs/${clubId}/members/${membershipId}/suspend`, {
    method: "PATCH",
  });
}

export function reinstateClubMember(clubId: number, membershipId: number): Promise<ClubMemberManagement> {
  return apiFetch<ClubMemberManagement>(`/api/clubs/${clubId}/members/${membershipId}/reinstate`, {
    method: "PATCH",
  });
}

/** Sends a request to join; the student is a member only once the leader approves it. */
export function joinClub(clubId: number): Promise<MyClub> {
  return apiFetch<MyClub>(`/api/clubs/${clubId}/join`, { method: "POST" });
}

export function leaveClub(clubId: number): Promise<MyClub> {
  return apiFetch<MyClub>(`/api/clubs/${clubId}/leave`, { method: "PATCH" });
}

export function getClubGallery(clubId: number): Promise<ClubGalleryItem[]> {
  return apiFetch<ClubGalleryItem[]>(`/api/clubs/${clubId}/gallery`, { method: "GET" });
}

export function addClubGalleryItem(
  clubId: number,
  request: ClubGalleryCreateRequest,
): Promise<ClubGalleryItem> {
  return apiFetch<ClubGalleryItem>(`/api/clubs/${clubId}/gallery`, {
    method: "POST",
    body: { ...request },
  });
}

export function deleteClubGalleryItem(clubId: number, galleryId: number): Promise<void> {
  return apiFetch<void>(`/api/clubs/${clubId}/gallery/${galleryId}`, { method: "DELETE" });
}

export function createClub(request: ClubCreateRequest): Promise<Club> {
  return apiFetch<Club>("/api/admin/clubs", {
    method: "POST",
    body: { ...request },
  });
}

export function deleteClub(clubId: number): Promise<void> {
  return apiFetch<void>(`/api/admin/clubs/${clubId}`, { method: "DELETE" });
}

