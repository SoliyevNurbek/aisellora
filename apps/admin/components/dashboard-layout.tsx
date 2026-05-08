"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { KeyRound, LayoutDashboard, ListChecks, MessageSquareText, Package, Settings, ShieldCheck, ShoppingCart } from "lucide-react";
import clsx from "clsx";
import { PropsWithChildren } from "react";
import { clearToken } from "../lib/auth";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/onboarding", label: "Setup", icon: Settings },
  { href: "/products", label: "Products", icon: Package },
  { href: "/faqs", label: "FAQ", icon: ListChecks },
  { href: "/leads", label: "Leads", icon: ShieldCheck },
  { href: "/conversations", label: "Conversations", icon: MessageSquareText },
  { href: "/orders", label: "Orders", icon: ShoppingCart },
  { href: "/security", label: "Security", icon: KeyRound },
];

export function DashboardLayout({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl gap-6 px-4 py-6 lg:px-8">
      <aside className="hidden w-64 shrink-0 rounded-[2rem] border border-white/10 bg-black/20 p-5 backdrop-blur lg:block">
        <div className="mb-8">
          <div className="text-xs uppercase tracking-[0.3em] text-glow">Sellora AI</div>
          <h1 className="mt-3 text-2xl font-semibold">Sales OS</h1>
          <p className="mt-2 text-sm text-mist">Seller workspace for products, leads, conversations, and orders.</p>
        </div>
        <nav className="space-y-2">
          {navItems.map((item) => {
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
          This area is only for seller operations. Platform admin pages are separated.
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
