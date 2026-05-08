import { ChangePasswordForm } from "../../../components/change-password-form";

export default function SellerSecurityPage() {
  return (
    <ChangePasswordForm
      requireCurrentPassword
      title="Security Settings"
      description="Seller akkaunti uchun parolni shu yerda yangilang."
    />
  );
}
