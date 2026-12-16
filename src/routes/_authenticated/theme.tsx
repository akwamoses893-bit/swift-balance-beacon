import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "@/lib/session";
import { Moon, Sun, Check } from "lucide-react";

export const Route = createFileRoute("/_authenticated/theme")({
  head: () => ({
    meta: [
      { title: "App theme — Swift Flow" },
      { name: "description", content: "Switch Swift Flow between the dark and light appearance." },
      { property: "og:title", content: "App theme — Swift Flow" },
      { property: "og:description", content: "Choose how Swift Flow looks on your device." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ThemePage,
});

export function ThemeChooser() {
  const { profile, update } = useSession();
  const current = profile?.theme ?? "dark";
  const options = [
    { id: "dark", label: "Dark", desc: "Easy on the eyes, our default look.", icon: Moon },
    { id: "light", label: "Light", desc: "Bright and crisp for daytime use.", icon: Sun },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => void update({ theme: o.id })}
          className={`flex items-start gap-3 rounded-2xl border p-5 text-left transition ${
            current === o.id ? "border-primary bg-primary/10" : "border-border bg-card"
          }`}
        >
          <o.icon className="mt-0.5 h-5 w-5 text-primary" />
          <div className="flex-1">
            <p className="text-sm font-semibold">{o.label}</p>
            <p className="text-xs text-muted-foreground">{o.desc}</p>
          </div>
          {current === o.id ? <Check className="h-4 w-4 text-primary" /> : null}
        </button>
      ))}
    </div>
  );
}

function ThemePage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">App theme</h1>
        <p className="text-sm text-muted-foreground">Your choice is saved to your account.</p>
      </div>
      <ThemeChooser />
    </div>
  );
}
