import { env } from "../config/env";

export function isSuperAdminEmail(email: string) {
  return email.trim().toLowerCase() === env.SUPER_ADMIN_LOGIN.trim().toLowerCase();
}
