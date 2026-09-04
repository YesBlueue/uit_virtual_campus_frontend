"use client";

import { Alert } from "@/components/ui/alert";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shell/page-header";
import { ProfileView } from "@/components/profile/profile-view";

export default function AdminProfilePage() {
  const { user, loading, bootstrapError } = useAuth();
  const staffProfile = user?.staffProfile;

  const fields = [
    { label: "Full name", value: user?.fullName ?? null, locked: true },
    { label: "University email", value: user?.email ?? null, locked: true },
    { label: "Phone", value: user?.phone ?? null, type: "tel" as const },
    { label: "Employee number", value: staffProfile?.employeeNumber ?? null, locked: true },
    { label: "Department", value: staffProfile?.department ?? null, locked: true },
    { label: "Position", value: staffProfile?.position ?? null, locked: true },
  ];

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Profile"]}
        title="Profile"
        description="Your account and staff details."
      />

      {loading ? (
        <Alert>Loading profile...</Alert>
      ) : bootstrapError ? (
        <Alert tone="error">{bootstrapError}</Alert>
      ) : !user ? (
        <Alert tone="error">Your profile could not be loaded.</Alert>
      ) : (
        <>
          {!staffProfile && (
            <div className="mb-4">
              <Alert>Staff profile not configured.</Alert>
            </div>
          )}
          <ProfileView
            initials={getInitials(user.fullName || user.email)}
            profileImage={user.profileImage}
            fields={fields}
          />
        </>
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
