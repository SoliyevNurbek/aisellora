"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { getToken } from "../lib/auth";
import { Button, Input, Panel, PasswordInput } from "./ui/shell";

type SellerRow = {
  id: string;
  email: string;
  role: "ADMIN" | "SELLER";
  mustChangePassword?: boolean;
  businessProfile?: {
    businessName?: string | null;
    businessCategory?: string | null;
  } | null;
};

export function AdminSellersBoard() {
  const [sellers, setSellers] = useState<SellerRow[]>([]);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [resetPasswords, setResetPasswords] = useState<Record<string, string>>({});

  async function load() {
    const token = getToken();
    if (!token) {
      return;
    }

    const data = await apiFetch<SellerRow[]>("/admin/sellers", {}, token);
    setSellers(data);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createSeller() {
    const token = getToken();
    if (!token) {
      return;
    }

    try {
      await apiFetch("/admin/sellers", {
        method: "POST",
        body: JSON.stringify({ login, password }),
      }, token);
      setMessage("Seller account created");
      setLogin("");
      setPassword("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to create seller");
    }
  }

  async function resetSellerPassword(sellerId: string) {
    const token = getToken();
    if (!token) {
      return;
    }

    const nextPassword = resetPasswords[sellerId];
    if (!nextPassword) {
      setMessage("Enter a new password first");
      return;
    }

    try {
      await apiFetch(`/admin/sellers/${sellerId}/password`, {
        method: "PATCH",
        body: JSON.stringify({ password: nextPassword }),
      }, token);
      setMessage("Seller password updated");
      setResetPasswords((current) => ({ ...current, [sellerId]: "" }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to update password");
    }
  }

  async function deleteSeller(sellerId: string, sellerLogin: string) {
    const token = getToken();
    if (!token) {
      return;
    }

    if (!window.confirm(`${sellerLogin} seller accountini o'chirasizmi?`)) {
      return;
    }

    try {
      await apiFetch(`/admin/sellers/${sellerId}`, {
        method: "DELETE",
      }, token);
      setMessage("Seller account deleted");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Failed to delete seller");
    }
  }

  return (
    <Panel>
      <h1 className="text-2xl font-semibold">Seller Accounts</h1>
      <p className="mt-2 text-sm text-mist">Admin bu yerda sellerlar uchun login va parol beradi.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Input placeholder="Seller login" value={login} onChange={(event) => setLogin(event.target.value)} />
        <PasswordInput placeholder="Temporary password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </div>
      <div className="mt-4 flex items-center gap-4">
        <Button onClick={createSeller}>Create seller</Button>
        {message ? <span className="text-sm text-glow">{message}</span> : null}
      </div>
      <div className="mt-6 space-y-3">
        {sellers.map((seller) => (
          <div key={seller.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
            <p><span className="text-mist">Login:</span> {seller.email}</p>
            <p><span className="text-mist">Role:</span> {seller.role}</p>
            <p><span className="text-mist">Password reset required:</span> {seller.mustChangePassword ? "Yes" : "No"}</p>
            <p><span className="text-mist">Business:</span> {seller.businessProfile?.businessName ?? "-"}</p>
            <p><span className="text-mist">Category:</span> {seller.businessProfile?.businessCategory ?? "-"}</p>
            {seller.role === "SELLER" ? (
              <div className="mt-4 flex flex-col gap-3 md:flex-row">
                <PasswordInput
                  placeholder="New password"
                  value={resetPasswords[seller.id] ?? ""}
                  onChange={(event) =>
                    setResetPasswords((current) => ({ ...current, [seller.id]: event.target.value }))
                  }
                />
                <Button onClick={() => resetSellerPassword(seller.id)}>Reset password</Button>
                <Button
                  onClick={() => deleteSeller(seller.id, seller.email)}
                  className="bg-red-500/90 text-white hover:bg-red-500"
                >
                  Delete seller
                </Button>
              </div>
            ) : null}
          </div>
        ))}
        {sellers.length === 0 ? <p className="text-sm text-mist">No sellers yet.</p> : null}
      </div>
    </Panel>
  );
}
