/** PENDING: asked to join, waiting for the leader. REJECTED: the leader declined; the student may ask again. */
export type ClubMembershipStatus = "PENDING" | "ACTIVE" | "LEFT" | "SUSPENDED" | "REJECTED";

export interface Club {
  clubId: number;
  clubName: string;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  logoUrl: string | null;
  leaderId: string;
  leaderName: string;
  /** The leader's account photo; null if they have none. */
  leaderProfileImage?: string | null;
  activeMemberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MyClub {
  clubId: number;
  clubName: string;
  logoUrl: string | null;
  leader: boolean;
  membershipStatus: ClubMembershipStatus;
  joinedAt: string;
}

export interface ClubMember {
  membershipId: number;
  fullName: string;
  joinedAt: string;
}

export interface ClubMemberManagement {
  membershipId: number;
  userId: string;
  fullName: string;
  email: string;
  studentNumber: string;
  department: string | null;
  year: number | null;
  status: ClubMembershipStatus;
  joinedAt: string;
}

export interface ClubGalleryItem {
  galleryId: number;
  clubId: number;
  imageUrl: string;
  caption: string | null;
  uploadedAt: string;
}

export interface ClubCreateRequest {
  leaderId: string;
  clubName: string;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  logoUrl?: string | null;
}

export interface ClubUpdateRequest {
  clubName: string;
  description?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  logoUrl?: string | null;
}

export interface ClubGalleryCreateRequest {
  imageUrl: string;
  caption?: string | null;
}

