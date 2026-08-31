import { PageHeader } from "@/components/shell/page-header";
import { ProfileView } from "@/components/profile/profile-view";

export default function AdminProfilePage() {
  return (
    <div>
      <PageHeader
        breadcrumb={["Home", "Profile"]}
        title="Profile"
        description="Your account details and sign-in settings."
      />
      <ProfileView
        initials="NN"
        records={[
          { label: "Full name", value: "Daw Nwe Ni" },
          { label: "University email", value: "nwe.ni@uit.edu.mm" },
          { label: "Staff ID", value: "UIT-STF-0118" },
          { label: "Department", value: "Registrar's Office" },
          { label: "Role", value: "Administrator" },
          { label: "Joined", value: "March 2019" },
        ]}
        phone="+95 9 250 118 004"
      />
    </div>
  );
}
