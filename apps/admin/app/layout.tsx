import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sellora AI",
  description: "Multi-tenant Telegram AI Sales Assistant",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
