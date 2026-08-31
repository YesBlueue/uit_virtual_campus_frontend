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
        records={[
          { label: "Full name", value: "Thet Naing" },
          { label: "University email", value: "thet.naing@uit.edu.mm" },
          { label: "Student ID", value: "UIT-2022-0431" },
          { label: "Section", value: "CS-3A" },
          { label: "Programme", value: "B.C.Sc. (Computer Science)" },
          { label: "Enrolled", value: "2022 – 2026" },
        ]}
        phone="+95 9 795 431 200"
      />
    </div>
  );
}
