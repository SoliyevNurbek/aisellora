import { DataTable } from "../../../components/data-table";

export default function LeadsPage() {
  return (
    <DataTable
      title="Leads"
      endpoint="/leads"
      columns={[
        { key: "customer.firstName", label: "Customer" },
        { key: "lastMessage", label: "Last message" },
        { key: "score", label: "Lead score" },
        { key: "status", label: "Status" },
        { key: "interestCategory", label: "Interest" },
        { key: "summary", label: "Summary" },
        { key: "orderIntent", label: "Order intent" },
      ]}
    />
  );
}
