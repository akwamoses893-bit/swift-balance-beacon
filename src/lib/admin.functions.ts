import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Forbidden");
}

/** Withdrawal codes the admin hands out to members. */
export const listSignupRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: wd } = await (supabaseAdmin as any)
      .from("withdrawal_codes")
      .select("id, user_id, code, used, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    const ids = [...new Set(((wd ?? []) as { user_id: string }[]).map((r) => r.user_id))];
    const { data: people } = ids.length
      ? await supabaseAdmin.from("profiles").select("id, email, full_name").in("id", ids)
      : { data: [] as { id: string; email: string; full_name: string }[] };
    const byId = new Map((people ?? []).map((p) => [p.id, p]));
    return ((wd ?? []) as any[])
      .map((r) => ({
        id: r.id as string,
        kind: "withdrawal" as const,
        email: byId.get(r.user_id)?.email ?? "",
        fullName: byId.get(r.user_id)?.full_name ?? "",
        code: r.code as string,
        used: r.used as boolean,
        createdAt: r.created_at as string,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

export const listPendingWithdrawals = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("transactions")
      .select("id, user_id, amount, status, method, details, created_at")
      .eq("kind", "withdrawal")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    const userIds = [...new Set((rows ?? []).map((row) => row.user_id))];
    const { data: profiles } = userIds.length
      ? await supabaseAdmin.from("profiles").select("id, full_name, email").in("id", userIds)
      : { data: [] as { id: string; full_name: string; email: string }[] };
    const byId = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
    return (rows ?? []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      amount: Number(row.amount),
      status: row.status,
      method: row.method,
      destination: summarizeWithdrawalDetails(row.details),
      createdAt: row.created_at,
      fullName: byId.get(row.user_id)?.full_name ?? "Swift Flow member",
      email: byId.get(row.user_id)?.email ?? "",
    }));
  });

function summarizeWithdrawalDetails(details: unknown) {
  if (!details || typeof details !== "object" || Array.isArray(details)) return "Payout details unavailable";
  const hiddenKeys = new Set(["processing_fee", "total_deducted"]);
  const entries = Object.entries(details)
    .filter(([key, value]) => !hiddenKeys.has(key) && (typeof value === "string" || typeof value === "number") && String(value).trim())
    .map(([key, value]) => `${key.replace(/_/g, " ")}: ${String(value)}`);
  return entries.join(" · ") || "Payout details unavailable";
}

export const completeWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { transactionId: string }) => data)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("transactions")
      .update({ status: "completed", approved_at: new Date().toISOString() })
      .eq("id", data.transactionId)
      .eq("kind", "withdrawal")
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!updated) throw new Error("This withdrawal is no longer pending.");
    return { ok: true as const };
  });

