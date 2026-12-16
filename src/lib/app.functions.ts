import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { calculateWithdrawalFee } from "@/lib/withdrawal-fee";

export const ADMIN_EMAIL = "cryptoboyyy958@gmail.com";
const ADMIN_PASSWORD = "Ilovemymom1$&&";

/** Creates a member account immediately — no sign-up code step. */
export const createMemberAccount = createServerFn({ method: "POST" })
  .inputValidator((d: { fullName: string; email: string; password: string }) => d)
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    const fullName = data.fullName.trim();
    if (!fullName || fullName.length > 80) throw new Error("Please enter your full name");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Enter a valid email address");
    if (data.password.length < 6) throw new Error("Password must be at least 6 characters");
    if (email === ADMIN_EMAIL) throw new Error("This email is reserved");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (existing) throw new Error("An account with this email already exists. Please sign in.");

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create your account");
    const userId = created.user.id;

    const { error: profError } = await supabaseAdmin.from("profiles").upsert({
      id: userId,
      email,
      full_name: fullName,
      balance: 0,
    });
    if (profError) throw new Error(profError.message);
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: "user" }, { onConflict: "user_id,role" });
    if (roleError) throw new Error(roleError.message);
    return { ok: true as const };
  });

/** Makes sure the admin account exists before the admin signs in. */
export const ensureAdminAccount = createServerFn({ method: "POST" })
  .inputValidator((d: { email: string; password: string }) => d)
  .handler(async ({ data }) => {
    if (data.email.trim().toLowerCase() !== ADMIN_EMAIL || data.password !== ADMIN_PASSWORD) {
      return { ok: false as const };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", ADMIN_EMAIL)
      .maybeSingle();
    let userId = prof?.id as string | undefined;
    if (!userId) {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: "Swift Flow Admin" },
      });
      if (error || !created.user) throw new Error(error?.message ?? "Admin setup failed");
      userId = created.user.id;
      await supabaseAdmin.from("profiles").insert({
        id: userId,
        email: ADMIN_EMAIL,
        full_name: "Swift Flow Admin",
        balance: 0,
      });
    }
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
    return { ok: true as const };
  });

export const fundUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { email: string; amount: number; note?: string }) => d)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a valid amount");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.trim().toLowerCase();
    const { data: target } = await supabaseAdmin
      .from("profiles")
      .select("id, balance, full_name, email")
      .eq("email", email)
      .maybeSingle();
    if (!target) throw new Error("No member found with that email");

    const next = Number(target.balance) + amount;
    const { error } = await supabaseAdmin.from("profiles").update({ balance: next }).eq("id", target.id);
    if (error) throw new Error(error.message);
    const { data: txRow, error: txError } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: target.id,
        kind: "deposit",
        amount,
        status: "completed",
        method: "Admin funding",
        note: data.note ?? "Account funded by Swift Flow",
      })
      .select("id, created_at")
      .single();
    if (txError) throw new Error(txError.message);
    return {
      ok: true as const,
      name: target.full_name,
      email: target.email,
      balance: next,
      txId: txRow.id,
      createdAt: txRow.created_at,
    };
  });

/** Member-to-member transfer by email — protected by the member's 4-digit PIN. */
export const transferFunds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { email: string; amount: number; note?: string; pin?: string }) => d)
  .handler(async ({ data, context }) => {
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a valid amount");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: me } = await supabaseAdmin
      .from("profiles")
      .select("id, balance, email, full_name, pin")
      .eq("id", context.userId)
      .maybeSingle();
    if (!me) throw new Error("Account not found");
    if (!me.pin) throw new Error("Create your 4-digit PIN first to send money");
    if (String(data.pin ?? "").replace(/\D/g, "") !== me.pin)
      throw new Error("Incorrect PIN. Enter the 4-digit PIN you created for your account.");
    const email = data.email.trim().toLowerCase();
    if (email === me.email) throw new Error("You cannot transfer to yourself");
    if (Number(me.balance) < amount) throw new Error("Insufficient balance for this transfer");

    const { data: target } = await supabaseAdmin
      .from("profiles")
      .select("id, balance, full_name")
      .eq("email", email)
      .maybeSingle();
    if (!target) throw new Error("No member found with that email");

    await supabaseAdmin.from("profiles").update({ balance: Number(me.balance) - amount }).eq("id", me.id);
    await supabaseAdmin
      .from("profiles")
      .update({ balance: Number(target.balance) + amount })
      .eq("id", target.id);
    await supabaseAdmin.from("transactions").insert([
      {
        user_id: me.id,
        kind: "transfer_out",
        amount,
        method: "Swift Flow transfer",
        note: `Sent to ${target.full_name || email}`,
      },
      {
        user_id: target.id,
        kind: "transfer_in",
        amount,
        method: "Swift Flow transfer",
        note: `Received from ${me.full_name || me.email}`,
      },
    ]);
    return { ok: true as const, name: target.full_name };
  });

/** Whether the member already has a withdrawal code waiting to be entered. */
export const getWithdrawalCodeStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any)
      .from("withdrawal_codes")
      .select("id")
      .eq("user_id", context.userId)
      .eq("used", false)
      .limit(1);
    return { pending: (data ?? []).length > 0 };
  });

/** Creates a 12-digit withdrawal code that only the admin can see. */
export const requestWithdrawalCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    await sb.from("withdrawal_codes").delete().eq("user_id", context.userId).eq("used", false);
    let code = "";
    for (let i = 0; i < 12; i++) code += String(Math.floor(Math.random() * 10));
    if (code[0] === "0") code = "1" + code.slice(1);
    const { error } = await sb.from("withdrawal_codes").insert({ user_id: context.userId, code });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Withdrawal request — 3% processing fee, PIN-protected, confirmed with an admin-issued code. */
export const requestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: { amount: number; method: string; details: Record<string, string>; code: string; pin?: string }) => d,
  )
  .handler(async ({ data, context }) => {
    const amount = Number(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter a valid amount");
    const { fee, totalDeducted: total } = calculateWithdrawalFee(amount);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;

    const { data: me } = await supabaseAdmin
      .from("profiles")
      .select("id, balance, pin")
      .eq("id", context.userId)
      .maybeSingle();
    if (!me) throw new Error("Account not found");
    if (!me.pin) throw new Error("Create your 4-digit PIN first to withdraw");
    if (String(data.pin ?? "").replace(/\D/g, "") !== me.pin)
      throw new Error("Incorrect PIN. Enter the 4-digit PIN you created for your account.");

    const { data: codeRow } = await sb
      .from("withdrawal_codes")
      .select("id")
      .eq("user_id", context.userId)
      .eq("code", String(data.code ?? "").replace(/\D/g, ""))
      .eq("used", false)
      .maybeSingle();
    if (!codeRow) throw new Error("That withdrawal code is not valid. Contact the admin for your code.");
    if (Number(me.balance) < total) {
      throw new Error("Insufficient balance — the 3% processing fee is added to the withdrawal amount");
    }
    const { data: dataRow, error } = await supabaseAdmin.from("transactions").insert({
      user_id: me.id,
      kind: "withdrawal",
      amount,
      status: "pending",
      method: data.method,
      details: { ...data.details, processing_fee: fee, total_deducted: total },
      note: `Withdrawal via ${data.method} · 3% processing fee ${fee.toFixed(2)} USD · Pending review`,
    }).select("id, created_at").single();
    if (error || !dataRow) throw new Error(error?.message ?? "Could not save your withdrawal request.");
    const { error: balanceError } = await supabaseAdmin
      .from("profiles")
      .update({ balance: Number(me.balance) - total })
      .eq("id", me.id);
    if (balanceError) {
      await supabaseAdmin.from("transactions").delete().eq("id", dataRow.id);
      throw new Error(balanceError.message);
    }
    const { error: codeError } = await sb.from("withdrawal_codes").update({ used: true }).eq("id", codeRow.id);
    if (codeError) throw new Error("Your withdrawal was saved, but the authorization code could not be closed. Please contact support.");
    return {
      ok: true as const,
      balance: Number(me.balance) - total,
      txId: dataRow.id,
      createdAt: dataRow.created_at,
      fee,
      totalDeducted: total,
    };
  });
