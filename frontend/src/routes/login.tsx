import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authenticateStaff } from "@/lib/preview-auth";
import { useWorkspaceData } from "@/lib/workspace-data";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in | Gopal Karpooram field sales" },
      { name: "description", content: "Marketing staff sign in with their phone number and password to take field orders and log expenses." },
      { property: "og:title", content: "Sign in | Gopal Karpooram field sales" },
      { property: "og:description", content: "Marketing staff sign in to take field orders and log expenses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { staff, signIn, sessionReady, currentStaff } = useWorkspaceData();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const anyCredentials = staff.some((p) => p.phone && p.password && p.status === "Active");

  useEffect(() => {
    if (sessionReady && currentStaff) navigate({ to: "/", replace: true });
  }, [sessionReady, currentStaff, navigate]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = authenticateStaff(staff, phone, password);
    if (!result.ok) return setError(result.error);
    signIn(result.staff.id);
    navigate({ to: "/", replace: true });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-secondary/40 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">GK</span>
          <h1 className="mt-4 font-display text-2xl font-semibold">Welcome back</h1>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to take orders and log expenses</p>
        </div>
        <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div>
            <label htmlFor="phone" className="text-sm font-medium">Phone number</label>
            <div className="mt-1.5 flex h-12 items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
              <span className="pl-3 pr-2 text-sm text-muted-foreground">+91</span>
              <input id="phone" type="tel" inputMode="numeric" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setError(""); }} placeholder="98765 43210" className="h-full min-w-0 flex-1 bg-transparent pr-3 text-base outline-none" />
            </div>
          </div>
          <div>
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <div className="relative mt-1.5">
              <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} className="h-12 pr-11 text-base" />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground">
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <Button type="submit" className="h-12 w-full gap-2 text-sm font-semibold"><LogIn className="size-4" /> Sign in</Button>
          <p className="text-center text-xs text-muted-foreground">Forgot your password? Ask your admin to reset it.</p>
        </form>
        {sessionReady && !anyCredentials && (
          <p className="mt-4 rounded-md border border-warning/30 bg-warning/5 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
            No team member has a phone number and password yet. Add them in <Link to="/admin" className="font-medium text-primary underline">Admin setup → Team</Link>.
          </p>
        )}
        <p className="mt-4 text-center text-[11px] text-muted-foreground">Preview sign-in — saved in this browser only, not secure.</p>
      </div>
    </main>
  );
}
