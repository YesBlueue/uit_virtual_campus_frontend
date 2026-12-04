"use client";

import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/components/auth/auth-provider";
import { PageHeader } from "@/components/shell/page-header";
import { StudentProfileCard } from "@/components/profile/student-profile-card";

export default function StudentProfilePage() {
  const { user, loading, bootstrapError } = useAuth();
  const profile = user?.studentProfile;

  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Profile"]}
        title="Profile"
        description="Your account and academic details. You can change everything except your university email."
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
        <StudentProfileCard key={user.userId} user={user} />
      )}
    </div>
  );
}
