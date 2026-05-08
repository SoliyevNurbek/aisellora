import { DataTable } from "../../../components/data-table";

export default function ConversationsPage() {
  return (
    <DataTable
      title="Conversations"
      endpoint="/conversations"
      columns={[
        { key: "customer.firstName", label: "Customer" },
        { key: "lastMessage", label: "Last message" },
        { key: "summary", label: "Summary" },
        { key: "updatedAt", label: "Updated" },
      ]}
    />
  );
}
