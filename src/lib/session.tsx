import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  balance: number;
  pin: string | null;
  language: string;
  theme: string;
  notif_index: number;
  created_at: string;
};

type Ctx = {
  profile: Profile | null;
  isAdmin: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  update: (patch: Partial<Profile>) => Promise<void>;
};

const SessionContext = createContext<Ctx>({
  profile: null,
  isAdmin: false,
  loading: true,
  refresh: async () => {},
  update: async () => {},
});

export function useSession() {
  return useContext(SessionContext);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    const user = auth.user;
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    const [{ data: prof }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (prof) setProfile({ ...prof, balance: Number(prof.balance) } as Profile);
    setIsAdmin(Boolean(roles?.some((r) => r.role === "admin")));
    setLoading(false);
  }, []);

  const update = useCallback(
    async (patch: Partial<Profile>) => {
      if (!profile) return;
      setProfile({ ...profile, ...patch } as Profile);
      await supabase.from("profiles").update(patch as never).eq("id", profile.id);
    },
    [profile],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Realtime balance / profile updates
  useEffect(() => {
    if (!profile?.id) return;
    const channel = supabase
      .channel(`profile-${profile.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${profile.id}` },
        (payload) => {
          const row = payload.new as Profile;
          setProfile((p) => (p ? { ...p, ...row, balance: Number(row.balance) } : p));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile?.id]);

  // Apply theme
  useEffect(() => {
    if (!profile) return;
    const theme = profile.theme ?? "dark";
    document.documentElement.classList.toggle("dark", theme !== "light");
    try {
      localStorage.setItem("sf-theme", theme);
    } catch {
      /* ignore */
    }
  }, [profile, profile?.theme]);

  return (
    <SessionContext.Provider value={{ profile, isAdmin, loading, refresh, update }}>
      {children}
    </SessionContext.Provider>
  );
}
