import { ChangePasswordForm } from "../../../components/change-password-form";

export default function AdminSecurityPage() {
  return (
    <ChangePasswordForm
      requireCurrentPassword
      title="Security Settings"
      description="Admin akkaunti uchun parolni shu yerda yangilang."
    />
  );
}
