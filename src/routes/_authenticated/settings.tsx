import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Camera, Loader2, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { LANGUAGES } from "@/lib/data/languages";
import { useSession } from "@/lib/session";
import { ThemeChooser } from "@/routes/_authenticated/theme";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Account settings — Swift Flow" },
      { name: "description", content: "Manage your Swift Flow profile, password, language and appearance." },
      { property: "og:title", content: "Account settings — Swift Flow" },
      { property: "og:description", content: "Manage your Swift Flow account preferences." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const field = "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

function SettingsPage() {
  const { profile, update } = useSession();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function choosePhoto(file?: File) {
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) return setError("Choose a JPG, PNG or WebP image.");
    if (file.size > 1024 * 1024) return setError("Your profile photo must be 1 MB or smaller.");
    const reader = new FileReader();
    reader.onload = () => void update({ avatar_url: String(reader.result) });
    reader.readAsDataURL(file);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!name.trim()) throw new Error("Enter your name");
      await update({ full_name: name.trim() });
      if (password) {
        if (password.length < 8) throw new Error("Your new password must be at least 8 characters");
        const { error: passwordError } = await supabase.auth.updateUser({ password });
        if (passwordError) throw passwordError;
        setPassword("");
      }
      setMessage("Your settings have been saved.");
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your profile and preferences.</p>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-4">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="Your profile" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/15 text-2xl font-bold text-primary">
              {(profile?.full_name || "S").charAt(0).toUpperCase()}
            </span>
          )}
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">
              <Camera className="h-4 w-4" /> Choose photo
              <input className="hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void choosePhoto(e.target.files?.[0])} />
            </label>
            <p className="mt-2 text-xs text-muted-foreground">JPG, PNG or WebP. Maximum 1 MB.</p>
          </div>
        </div>

        <form onSubmit={saveProfile} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">Full name</label>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">Email address</label>
            <input className={`${field} opacity-70`} value={profile?.email ?? ""} disabled />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">New password</label>
            <input className={field} type="password" placeholder="Leave blank to keep your password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="mt-1.5 text-xs text-muted-foreground">Forgot your password? No code needed — just enter a new one here and save.</p>
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-muted-foreground">Language</label>
            <select className={field} value={profile?.language ?? "en"} onChange={(e) => void update({ language: e.target.value })}>
              {LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
            </select>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          {message ? <p className="text-sm text-primary">{message}</p> : null}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <div><h2 className="font-semibold">App appearance</h2><p className="text-sm text-muted-foreground">Choose the look used across your account.</p></div>
        <ThemeChooser />
      </section>
    </div>
  );
}