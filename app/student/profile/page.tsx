"use client";

import { Alert } from "@/components/ui/alert";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shell/page-header";
import { ProfileView } from "@/components/profile/profile-view";
import { formatAcademicGroup } from "@/lib/academic-groups";

export default function StudentProfilePage() {
  const { user, loading, bootstrapError } = useAuth();
  const profile = user?.studentProfile;

  const fields = [
    { label: "Full name", value: user?.fullName ?? null, locked: true },
    { label: "University email", value: user?.email ?? null, locked: true },
    { label: "Phone", value: user?.phone ?? null, type: "tel" as const },
    { label: "Student number", value: profile?.studentNumber ?? null, locked: true },
    { label: "Year", value: profile?.year ? `Year ${profile.year}` : null, locked: true },
    { label: "Academic identity", value: formatAcademicGroup(profile?.academicGroup), locked: true },
    { label: "Department", value: profile?.department ?? null, locked: true },
    { label: "Programme", value: profile?.programme ?? null, locked: true },
  ];

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Profile"]}
        title="Profile"
        description="Your account and academic details."
      />

      {loading ? (
        <Alert>Loading profile...</Alert>
      ) : bootstrapError ? (
        <Alert tone="error">{bootstrapError}</Alert>
      ) : !user ? (
        <Alert tone="error">Your profile could not be loaded.</Alert>
      ) : !profile ? (
        <Alert tone="warning">Student profile not configured.</Alert>
      ) : (
        <ProfileView
          initials={getInitials(user.fullName || user.email)}
          profileImage={user.profileImage}
          fields={fields}
        />
      )}
    </div>
  );
}

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  );
}
