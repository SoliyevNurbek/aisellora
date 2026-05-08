import { NextResponse } from "next/server";

export function middleware() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*", "/products/:path*", "/faqs/:path*", "/leads/:path*", "/conversations/:path*", "/orders/:path*", "/security", "/admin/:path*", "/change-password"],
};
