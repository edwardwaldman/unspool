import type { Metadata } from "next";
import { AuthModal } from "@/components/auth/auth-modal";
import { LoginScreen } from "@/components/auth/login-screen";
import { Toaster } from "@/components/ui/toast";
import { safeNextPath } from "@/lib/config";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNextPath(typeof sp.next === "string" ? sp.next : null);
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-paper px-6 py-12">
      <LoginScreen next={next} error={typeof sp.error === "string" ? sp.error : undefined} mode={sp.mode === "signup" ? "signup" : "login"} />
      <AuthModal />
      <Toaster />
    </div>
  );
}
