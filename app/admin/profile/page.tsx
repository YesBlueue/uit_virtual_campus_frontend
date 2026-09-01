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
        fields={[
          { label: "Full name", value: "Daw Nwe Ni", locked: true },
          { label: "University email", value: "nwe.ni@uit.edu.mm", locked: true },
          { label: "Staff ID", value: "UIT-STF-0118", locked: true },
          { label: "Department", value: "Registrar's Office" },
          // ponytail: self-editable role is a privilege-escalation hole. Lock this
          // to an HR-owned field once auth and roles exist on the backend.
          { label: "Role", value: "Administrator" },
          { label: "Joined", value: "March 2019" },
          {
            label: "Contact phone",
            value: "+95 9 250 118 004",
            type: "tel",
            hint: "Used for approval and schedule notifications.",
          },
        ]}
      />
    </div>
  );
}
