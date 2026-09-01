import { PageHeader } from "@/components/shell/page-header";
import { ProfileView } from "@/components/profile/profile-view";

export default function StudentProfilePage() {
  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Profile"]}
        title="Profile"
        description="Your account details and sign-in settings."
      />
      <ProfileView
        initials="TN"
        fields={[
          { label: "Full name", value: "Thet Naing", locked: true },
          { label: "University email", value: "thet.naing@uit.edu.mm", locked: true },
          { label: "Student ID", value: "UIT-2022-0431", locked: true },
          { label: "Section", value: "CS-3A" },
          { label: "Programme", value: "B.C.Sc. (Computer Science)" },
          { label: "Year", value: "3rd year" },
          {
            label: "Contact phone",
            value: "+95 9 795 431 200",
            type: "tel",
            hint: "Used for reservation and event reminders.",
          },
        ]}
      />
    </div>
  );
}
