import { ResourceManager } from "../../../components/resource-manager";

export default function FaqPage() {
  return (
    <ResourceManager
      title="FAQ"
      endpoint="/faqs"
      initialState={{
        question: "",
        answer: "",
        category: "",
      }}
      fields={[
        { key: "question", label: "Question" },
        { key: "answer", label: "Answer", type: "textarea" },
        { key: "category", label: "Category" },
      ]}
    />
  );
}
