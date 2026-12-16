import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, Send, UserRound, X, ArrowLeft, Headset } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { timeAgo } from "@/lib/format";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/support")({
  head: () => ({
    meta: [
      { title: "Help & support — Swift Flow" },
      { name: "description", content: "Message Swift Flow support and view replies." },
      { property: "og:title", content: "Help & support — Swift Flow" },
      { property: "og:description", content: "Get help with your Swift Flow account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SupportPage,
});

type Message = {
  id: string;
  user_id: string;
  sender: string;
  body: string;
  image_url: string | null;
  read: boolean;
  created_at: string;
};

/** Shrinks a photo to at most 1280px and returns it as a JPEG data URL. */
function shrinkImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => reject(new Error("Could not read that photo"));
    img.src = URL.createObjectURL(file);
  });
}

/** Professional automated greeting, matched to the visitor's local time of day. */
function greeting() {
  const h = new Date().getHours();
  const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  return `Good ${part}, and thank you for contacting Swift Flow support. Please kindly drop your message — our team will review it and respond to you as soon as possible.`;
}

function SupportPage() {
  const { profile, isAdmin } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [selectedUser, setSelectedUser] = useState("");
  const [body, setBody] = useState("");
  const [photo, setPhoto] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prefilledMessage = sessionStorage.getItem("sf-support-prefill");
    if (!prefilledMessage) return;
    setBody(prefilledMessage);
    sessionStorage.removeItem("sf-support-prefill");
  }, []);

  const load = async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from("support_messages")
      .select("id, user_id, sender, body, image_url, read, created_at")
      .order("created_at");
    setMessages((data ?? []) as Message[]);
  };

  useEffect(() => {
    if (!profile?.id) return;
    void load();
    if (isAdmin) {
      void supabase.from("profiles").select("id, full_name, email").then(({ data }) => {
        const map: Record<string, string> = {};
        (data ?? []).forEach((p) => (map[p.id] = p.full_name || p.email));
        setNames(map);
      });
    }
    const channel = supabase
      .channel(`support-${profile.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "support_messages" }, () => void load())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, isAdmin]);

  const userIds = useMemo(() => {
    const ids = [...new Set(messages.filter((m) => m.sender !== "system").map((m) => m.user_id))];
    const last = (id: string) => messages.filter((m) => m.user_id === id).at(-1)?.created_at ?? "";
    return ids.sort((a, b) => last(b).localeCompare(last(a)));
  }, [messages]);
  const activeUser = isAdmin ? selectedUser : profile?.id || "";
  const thread = messages.filter((m) => m.user_id === activeUser);
  const otherSide = isAdmin ? "user" : "admin";

  // Mark the other side's messages as read once they're on screen.
  useEffect(() => {
    if (!activeUser) return;
    const unreadIds = thread.filter((m) => m.sender === otherSide && !m.read).map((m) => m.id);
    if (unreadIds.length === 0) return;
    void supabase.from("support_messages").update({ read: true }).in("id", unreadIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUser, messages]);

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    setPhoto(await shrinkImage(file));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if ((!body.trim() && !photo) || !activeUser) return;
    setBusy(true);
    // First contact with support gets the automated greeting before the member's message.
    const isFirstContact = !isAdmin && !messages.some((m) => m.user_id === activeUser && m.sender !== "system");
    if (isFirstContact) {
      await supabase.from("support_messages").insert({
        user_id: activeUser,
        sender: "system",
        body: greeting(),
        image_url: null,
        read: true,
      });
    }
    await supabase.from("support_messages").insert({
      user_id: activeUser,
      sender: isAdmin ? "admin" : "user",
      body: body.trim(),
      image_url: photo || null,
    });
    // Replying to a thread means the admin has seen it — clear that client's unread messages.
    if (isAdmin) {
      await supabase
        .from("support_messages")
        .update({ read: true })
        .eq("user_id", activeUser)
        .eq("sender", "user")
        .eq("read", false);
    }
    setBody("");
    setPhoto("");
    setBusy(false);
    await load();
  }

  const unreadFor = (id: string) =>
    messages.filter((m) => m.user_id === id && m.sender === "user" && !m.read).length;

  // ----- Admin: conversation list (WhatsApp style) -----
  if (isAdmin && !selectedUser) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold">Help & support</h1>
          <p className="text-sm text-muted-foreground">Pick a member conversation to reply.</p>
        </div>
        <section className="rounded-2xl border border-border bg-card p-2">
          {userIds.length === 0 ? (
            <p className="px-3 py-6 text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            userIds.map((id) => {
              const last = [...messages].reverse().find((m) => m.user_id === id);
              const unread = unreadFor(id);
              return (
                <button
                  key={id}
                  onClick={() => setSelectedUser(id)}
                  className="mb-1 flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-muted"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary">
                    {(names[id] || "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{names[id] ?? `Member ${id.slice(0, 8)}`}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {last?.sender === "system"
                        ? "Support greeting"
                        : last?.image_url && !last.body
                          ? "📷 Photo"
                          : last?.body}
                    </span>
                  </span>
                  {unread > 0 ? (
                    <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-destructive-foreground">{unread}</span>
                  ) : null}
                </button>
              );
            })
          )}
        </section>
      </div>
    );
  }

  const threadTitle = isAdmin ? names[activeUser] ?? `Member ${activeUser.slice(0, 8)}` : "Support team";

  return (
    <div className="space-y-5">
      {isAdmin ? (
        <button
          onClick={() => setSelectedUser("")}
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> All conversations
        </button>
      ) : (
        <div>
          <h1 className="text-xl font-bold">Help & support</h1>
          <p className="text-sm text-muted-foreground">
            Send a message or photo directly to the Swift Flow administrator.
          </p>
        </div>
      )}
      <section className="flex min-h-[480px] flex-col rounded-2xl border border-border bg-card">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
            {isAdmin ? <UserRound className="h-4 w-4" /> : <Headset className="h-4 w-4" />}
          </span>
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{threadTitle}</p>
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Online
          </span>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {thread.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages in this conversation yet.</p>
          ) : (
            thread.map((message) =>
              message.sender === "system" ? (
                <p
                  key={message.id}
                  className="mx-auto max-w-[90%] rounded-xl bg-muted/70 px-4 py-2 text-center text-xs italic text-muted-foreground"
                >
                  {message.body}
                </p>
              ) : (
                <div
                  key={message.id}
                  className={`max-w-[85%] animate-fade-in rounded-2xl px-4 py-3 text-sm ${
                    message.sender === (isAdmin ? "admin" : "user")
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-muted"
                  }`}
                >
                  {message.image_url ? (
                    <a href={message.image_url} target="_blank" rel="noreferrer">
                      <img src={message.image_url} alt="Shared photo" className="mb-2 max-h-64 rounded-xl object-cover" />
                    </a>
                  ) : null}
                  {message.body ? <p>{message.body}</p> : null}
                  <p className="mt-1 text-[11px] opacity-70">{timeAgo(message.created_at)}</p>
                </div>
              ),
            )
          )}
        </div>
        {photo ? (
          <div className="relative mx-4 mt-3 w-fit">
            <img src={photo} alt="Photo to send" className="h-20 rounded-lg object-cover" />
            <button
              type="button"
              onClick={() => setPhoto("")}
              aria-label="Remove photo"
              className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : null}
        <form onSubmit={send} className="m-4 mt-3 flex gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickPhoto} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach photo"
            className="rounded-xl border border-border px-3 text-muted-foreground hover:text-primary"
          >
            <ImagePlus className="h-5 w-5" />
          </button>
          <input
            className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
            placeholder="Type your message"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button
            disabled={!activeUser || busy}
            aria-label="Send message"
            className="rounded-xl bg-primary px-4 text-primary-foreground disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      </section>
    </div>
  );
}
