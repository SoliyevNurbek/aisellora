import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("sellora_token")?.value;

  if (!token) {
    redirect("/login");
  }

  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf-8")) as {
      role?: "ADMIN" | "SELLER";
      mustChangePassword?: boolean;
    };
    if (payload.mustChangePassword) {
      redirect("/change-password");
    }
    redirect(payload.role === "ADMIN" ? "/admin/sellers" : "/dashboard");
  } catch {
    redirect("/login");
  }
}
