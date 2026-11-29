"use client";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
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
        <Card>
          <div aria-busy="true" className="flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <div className="skeleton size-14 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-48 rounded" />
                <div className="skeleton h-3 w-64 rounded" />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="skeleton h-3 w-24 rounded" />
                  <div className="skeleton h-4 w-40 rounded" />
                </div>
              ))}
            </div>
          </div>
        </Card>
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
