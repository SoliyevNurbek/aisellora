"use client";

import Link from "next/link";
import clsx from "clsx";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "../lib/api";
import { setToken } from "../lib/auth";
import { getPasswordChecks, isSecurePassword } from "../lib/password-strength";
import { Button, Input, Panel, PasswordInput } from "./ui/shell";

const phonePattern = /^[+\d\s()-]{7,}$/;

export function RegisterForm() {
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    login: "",
    password: "",
    passwordConfirmation: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const passwordChecks = useMemo(() => getPasswordChecks(form.password), [form.password]);
  const passwordSecure = isSecurePassword(form.password);
  const passwordsMatch = form.password.length > 0 && form.password === form.passwordConfirmation;
  const phoneValid = phonePattern.test(form.phone);
  const formValid =
    form.firstName.trim().length > 0 &&
    form.lastName.trim().length > 0 &&
    phoneValid &&
    /^[a-zA-Z0-9._-]{3,32}$/.test(form.login) &&
    passwordSecure &&
    passwordsMatch;

  async function submit() {
    if (!formValid) {
      return;
    }

    try {
      setLoading(true);
      setError("");
      const result = await apiFetch<{ token: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setToken(result.token);
      router.push("/dashboard");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Panel className="w-full max-w-xl">
      <div className="mb-6">
        <div className="text-xs uppercase tracking-[0.25em] text-glow">Sellora AI</div>
        <h1 className="mt-3 text-3xl font-semibold">Seller Registration</h1>
        <p className="mt-2 text-sm text-mist">Ism, telefon va login ma'lumotlarini kiriting, keyin xavfsiz parol yarating.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          placeholder="Ism"
          value={form.firstName}
          onChange={(event) => setForm((current) => ({ ...current, firstName: event.target.value }))}
        />
        <Input
          placeholder="Familiya"
          value={form.lastName}
          onChange={(event) => setForm((current) => ({ ...current, lastName: event.target.value }))}
        />
        <Input
          placeholder="Telefon raqam"
          value={form.phone}
          className={clsx(form.phone.length > 0 && (phoneValid ? "border-emerald-400/70" : "border-red-400/70"))}
          onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
        />
        <Input
          placeholder="Login"
          value={form.login}
          className={clsx(
            form.login.length > 0 &&
              (/^[a-zA-Z0-9._-]{3,32}$/.test(form.login) ? "border-emerald-400/70" : "border-red-400/70"),
          )}
          onChange={(event) => setForm((current) => ({ ...current, login: event.target.value }))}
        />
      </div>
      <div className="mt-4 space-y-4">
        <div>
          <PasswordInput
            placeholder="Parol"
            value={form.password}
            className={clsx(
              form.password.length > 0 &&
                (passwordSecure ? "border-emerald-400/70 shadow-[0_0_0_1px_rgba(52,211,153,0.35)]" : "border-red-400/70 shadow-[0_0_0_1px_rgba(248,113,113,0.25)]"),
            )}
            onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
          />
          <div className="mt-3 space-y-1 text-sm">
            {passwordChecks.map((check) => (
              <p key={check.label} className={check.passed ? "text-emerald-300" : "text-red-300"}>
                {check.label}
              </p>
            ))}
          </div>
        </div>
        <div>
          <PasswordInput
            placeholder="Parol tasdig'i"
            value={form.passwordConfirmation}
            className={clsx(
              form.passwordConfirmation.length > 0 &&
                (passwordsMatch ? "border-emerald-400/70" : "border-red-400/70"),
            )}
            onChange={(event) => setForm((current) => ({ ...current, passwordConfirmation: event.target.value }))}
          />
          {form.passwordConfirmation.length > 0 ? (
            <p className={clsx("mt-2 text-sm", passwordsMatch ? "text-emerald-300" : "text-red-300")}>
              {passwordsMatch ? "Parollar mos" : "Parollar mos emas"}
            </p>
          ) : null}
        </div>
      </div>
      {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}
      <Button disabled={!formValid || loading} onClick={submit} className="mt-6 w-full">
        {loading ? "Please wait..." : "Ro'yxatdan o'tish"}
      </Button>
      <p className="mt-4 text-center text-sm text-mist">
        Akkauntingiz bormi?{" "}
        <Link href="/login" className="text-glow">
          Login qiling
        </Link>
      </p>
    </Panel>
  );
}
