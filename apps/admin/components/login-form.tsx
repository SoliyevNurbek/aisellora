"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "../lib/api";
import { getTokenPayload, setToken } from "../lib/auth";
import { Button, Input, Panel, PasswordInput } from "./ui/shell";

export function LoginForm() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit() {
    try {
      setLoading(true);
      setError("");
      const result = await apiFetch<{ token: string }>(`/auth/login`, {
        method: "POST",
        body: JSON.stringify({ login, password }),
      });
      setToken(result.token);
      const payload = getTokenPayload();
      if (!payload) {
        throw new Error("Session setup failed. Please log in again.");
      }
      if (payload.mustChangePassword) {
        router.push("/change-password");
        return;
      }
      router.push(payload.role === "ADMIN" ? "/admin/sellers" : "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auth failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel className="w-full max-w-md">
      <div className="mb-6">
        <div className="text-xs uppercase tracking-[0.25em] text-glow">Sellora AI</div>
        <h1 className="mt-3 text-3xl font-semibold">Seller Console</h1>
        <p className="mt-2 text-sm text-mist">Manage your Telegram sales assistant, products, leads, and conversations.</p>
      </div>
      <div className="space-y-4">
        <Input placeholder="Login" value={login} onChange={(e) => setLogin(e.target.value)} />
        <PasswordInput
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <Button disabled={loading} onClick={submit} className="w-full">
          {loading ? "Please wait..." : "Login"}
        </Button>
      </div>
      <p className="mt-4 text-center text-sm text-mist">
        Akkauntingiz yo'qmi?{" "}
        <Link href="/register" className="text-glow">
          Ro'yxatdan o'ting
        </Link>
      </p>
    </Panel>
  );
}
