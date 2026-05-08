"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PropsWithChildren } from "react";
import clsx from "clsx";
import { KeyRound, Settings, ShoppingCart, Users } from "lucide-react";
import { clearToken } from "../lib/auth";

const adminNavItems = [
  { href: "/admin/sellers", label: "Sellers", icon: Users },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/security", label: "Security", icon: KeyRound },
];

export function AdminLayout({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl gap-6 px-4 py-6 lg:px-8">
      <aside className="hidden w-72 shrink-0 rounded-[2rem] border border-white/10 bg-[linear-gradient(180deg,rgba(215,234,245,0.14),rgba(0,0,0,0.14))] p-5 backdrop-blur lg:block">
        <div className="mb-8">
          <div className="text-xs uppercase tracking-[0.3em] text-glow">Sellora Admin</div>
          <h1 className="mt-3 text-2xl font-semibold">Control Room</h1>
          <p className="mt-2 text-sm text-mist">Platform sellers, orders, and operational control live here.</p>
        </div>
        <nav className="space-y-2">
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition",
                  active ? "bg-white text-ink" : "text-mist hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-mist">
          <div className="mb-2 flex items-center gap-2 text-white">
            <Settings className="h-4 w-4" />
            Admin Zone
          </div>
          Seller dashboard routes are isolated from this area.
        </div>
        <button
          onClick={() => {
            clearToken();
            router.push("/login");
          }}
          className="mt-8 text-sm text-mist underline-offset-4 hover:underline"
        >
          Sign out
        </button>
      </aside>
      <main className="flex-1">{children}</main>
    </div>
  );
}
