import { createFileRoute, Outlet, redirect, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SessionProvider, useSession } from "@/lib/session";
import { money } from "@/lib/format";
import { PayoutPopups } from "@/components/PayoutPopups";
import { AdminCodeAlerts } from "@/components/AdminCodeAlerts";
import { PinGate } from "@/components/PinGate";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Banknote,
  Palette,
  Bell,
  Lock,
  Settings,
  Star,
  LifeBuoy,
  FileText,
  LineChart,
  Send,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: () => (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  ),
});

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/withdraw", label: "Withdraw", icon: Banknote },
  { to: "/stocks", label: "Stocks", icon: LineChart },
  { to: "/transfer", label: "Send money", icon: Send },
  { to: "/theme", label: "App theme", icon: Palette },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/privacy", label: "Privacy & security", icon: Lock },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/reviews", label: "Reviews", icon: Star },
  { to: "/support", label: "Help & support", icon: LifeBuoy },
  { to: "/terms", label: "Terms of Service", icon: FileText },
] as const;

function Shell() {
  const { profile, isAdmin, loading } = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [profile?.id]);

  async function signOut() {
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  const items = isAdmin
    ? ([{ to: "/dashboard", label: "Admin dashboard", icon: ShieldCheck }, ...NAV.slice(1)] as const)
    : NAV;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 overflow-y-auto border-r border-border bg-card p-5 transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-5 flex items-center justify-between">
          <span className="text-lg font-bold">
            Swift<span className="text-primary">Flow</span>
          </span>
          <button className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 rounded-2xl border border-border bg-background/60 p-4">
          <div className="flex items-center gap-3">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Your profile" className="h-11 w-11 rounded-full object-cover" />
            ) : (
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary">
                {(profile?.full_name || "S").charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{profile?.full_name || "Swift Flow member"}</p>
              <p className="truncate text-xs text-muted-foreground">{profile?.email}</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl bg-brand-gradient px-3 py-2.5 text-primary-foreground">
            <p className="text-xs opacity-80">Available balance</p>
            <p className="font-semibold">{money(profile?.balance ?? 0)}</p>
          </div>
        </div>

        <nav className="space-y-1">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              activeProps={{ className: "bg-primary/15 text-primary" }}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-muted-foreground transition hover:bg-muted"
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
          <button
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-destructive transition hover:bg-muted"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </nav>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />
      ) : null}

      {/* Main */}
      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/90 px-4 py-3 backdrop-blur">
          <button className="lg:hidden" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm text-muted-foreground lg:block">
            {isAdmin ? "Administrator console" : `Welcome back, ${profile?.full_name || "member"}`}
          </div>
          <div className="flex items-center gap-3">
            <Link to="/notifications" className="relative rounded-full p-2 hover:bg-muted">
              <Bell className="h-5 w-5" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
            </Link>
            <div className="hidden text-right sm:block">
              <p className="text-xs text-muted-foreground">Balance</p>
              <p className="text-sm font-semibold">{money(profile?.balance ?? 0)}</p>
            </div>
            <Link to="/settings">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Your profile"
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/20 text-sm font-semibold text-primary">
                  {(profile?.full_name || "S").charAt(0).toUpperCase()}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6">
          {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : <Outlet />}
        </main>
        {!loading && !isAdmin ? <PayoutPopups /> : null}
        {!loading && !isAdmin ? <PinGate /> : null}
        {!loading && isAdmin ? <AdminCodeAlerts /> : null}
      </div>
    </div>
  );
}
