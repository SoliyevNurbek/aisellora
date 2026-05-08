"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "../lib/api";
import { getToken, getTokenPayload, setToken } from "../lib/auth";
import { getPasswordChecks, isSecurePassword } from "../lib/password-strength";
import { Button, Panel, PasswordInput } from "./ui/shell";

export function ChangePasswordForm({
  requireCurrentPassword = false,
  title = "Change Password",
  description = "Parolingizni yangilang.",
}: {
  requireCurrentPassword?: boolean;
  title?: string;
  description?: string;
}) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const passwordChecks = getPasswordChecks(newPassword);
  const passwordSecure = isSecurePassword(newPassword);

  async function submit() {
    const token = getToken();
    if (!token) {
      router.push("/login");
      return;
    }

    if (requireCurrentPassword && !oldPassword) {
      setMessage("Current password is required");
      return;
    }

    if (!passwordSecure) {
      setMessage("New password is not strong enough");
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      const result = await apiFetch<{ token: string }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          oldPassword: oldPassword || undefined,
          newPassword,
        }),
      }, token);
      setToken(result.token);
      const payload = getTokenPayload();
      router.push(payload?.role === "ADMIN" ? "/admin/sellers" : "/dashboard");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Password update failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel className="w-full max-w-md">
      <div className="mb-6">
        <div className="text-xs uppercase tracking-[0.25em] text-glow">Sellora AI</div>
        <h1 className="mt-3 text-3xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-mist">{description}</p>
      </div>
      <div className="space-y-4">
        {requireCurrentPassword ? (
          <PasswordInput
            placeholder="Current password"
            value={oldPassword}
            onChange={(event) => setOldPassword(event.target.value)}
          />
        ) : null}
        <PasswordInput
          placeholder="New password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        <div className="space-y-1 text-sm">
          {passwordChecks.map((check) => (
            <p key={check.label} className={check.passed ? "text-emerald-300" : "text-red-300"}>
              {check.label}
            </p>
          ))}
        </div>
        {message ? <p className="text-sm text-red-300">{message}</p> : null}
        <Button disabled={loading || !passwordSecure || (requireCurrentPassword && !oldPassword)} onClick={submit} className="w-full">
          {loading ? "Please wait..." : "Save new password"}
        </Button>
      </div>
    </Panel>
  );
}
