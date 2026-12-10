import ApprovedRISTable from "@/components/ris-approval/ApprovedRISTable";
import AvailableRISTable from "@/components/ris-approval/AvailableRISTable";

export default function RISApprovalPage() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <ApprovedRISTable />
      <AvailableRISTable />
    </div>
  );
}