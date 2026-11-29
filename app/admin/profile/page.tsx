"use client";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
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
