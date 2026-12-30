import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { OUTPUT, SYSTEM, type AiContext, type AiOutput, type AiTask } from "../shared/ai.js";
import type { AiDeps } from "./ai.js";

const env = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Variable serveur manquante : ${k}`);
  return v;
};

/** Client « service » : il ignore les règles RLS. Toute requête doit donc filtrer sur user_id. */
export const admin = () =>
  createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

export async function userIdFrom(db: SupabaseClient, token: string) {
  const { data, error } = await db.auth.getUser(token);
  return error ? null : (data.user?.id ?? null);
}

export function realDeps(): AiDeps {
  const db = admin();
  const claude = new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") });
  const list = async (table: string, userId: string, limit: number) => {
    const { data, error } = await db.from(table).select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit);
    if (error) throw error;
    return data;
  };
  const one = async (table: string, userId: string, id: string) => {
    const { data, error } = await db.from(table).select("*").eq("user_id", userId).eq("id", id).maybeSingle();
    if (error) throw error;
    return data;
  };
  return {
    userId: (token) => userIdFrom(db, token),
    async context(userId, req) {
      const { data: profile, error } = await db.from("profiles").select("*").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      if (!profile) return null;
      const [stories, rules, questions] = await Promise.all([list("stories", userId, 40), list("rules", userId, 50), list("questions", userId, 40)]);
      const ctx = { profile, stories, rules, questions } as AiContext;
      if (req.task === "answer") {
        const q = await one("questions", userId, req.question_id);
        if (!q || q.status !== "open") return null;
        ctx.question = q;
        if (q.story_id) ctx.story = (await one("stories", userId, q.story_id)) ?? undefined;
      }
      if (req.task === "draft") { const s = await one("stories", userId, req.story_id); if (!s) return null; ctx.story = s; }
      if (req.task === "fix") { const p = await one("posts", userId, req.post_id); if (!p || p.status !== "new") return null; ctx.post = p; }
      return ctx;
    },
    async consume(userId) {
      const { data, error } = await db.rpc("consume_ai", { p_user: userId });
      if (error) throw error;
      return data === true;
    },
    async refund(userId) {
      const { error } = await db.rpc("refund_ai", { p_user: userId });
      if (error) throw error;
    },
    async ask<T extends AiTask>(task: T, prompt: string): Promise<AiOutput[T]> {
      const res = await claude.beta.messages.parse({
        model: process.env.CLAUDE_MODEL || "claude-opus-5-6",
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM,
        messages: [{ role: "user", content: prompt }],
        output_config: { effort: task === "draft" ? "medium" : "low", format: betaZodOutputFormat(OUTPUT[task]) },
      });
      if (res.stop_reason !== "end_turn" || !res.parsed_output) throw new Error(`Réponse inutilisable : ${res.stop_reason}`);
      return res.parsed_output as AiOutput[T];
    },
  };
}
