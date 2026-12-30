import { AiRequest, buildPrompt, type AiContext, type AiOutput, type AiTask } from "../shared/ai.js";

export interface AiDeps {
  /** Identifiant de l'utilisateur, ou null si le jeton est absent ou invalide. */
  userId(token: string): Promise<string | null>;
  /** Contexte lu en base pour CET utilisateur, ou null si l'élément demandé n'est pas à lui. */
  context(userId: string, req: AiRequest): Promise<AiContext | null>;
  consume(userId: string): Promise<boolean>;
  refund(userId: string): Promise<void>;
  ask<T extends AiTask>(task: T, prompt: string): Promise<AiOutput[T]>;
}

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const bearer = (r: Request) => /^Bearer (\S+)$/.exec(r.headers.get("authorization") ?? "")?.[1] ?? "";

export async function handleAi(request: Request, deps: AiDeps): Promise<Response> {
  const token = bearer(request);
  const userId = token ? await deps.userId(token) : null;
  if (!userId) return json(401, { error: "Ta session a expiré. Reconnecte-toi." });

  const raw = await request.text();
  if (raw.length > 10_000) return json(413, { error: "Texte trop long." });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json(400, { error: "Demande illisible." }); }
  const parsed = AiRequest.safeParse(body);
  if (!parsed.success) return json(400, { error: "Demande invalide." });

  const ctx = await deps.context(userId, parsed.data);
  if (!ctx) return json(404, { error: "Élément introuvable." });
  if (!(await deps.consume(userId))) return json(402, { error: "Tu as utilisé tous tes appels à l'agent ce mois-ci." });
  try {
    return json(200, await deps.ask(parsed.data.task, buildPrompt(parsed.data, ctx)));
  } catch (e) {
    await deps.refund(userId).catch(() => {});
    // Le détail reste dans les journaux du serveur : ni texte de l'utilisateur, ni clé.
    console.error("ai_error", parsed.data.task, e instanceof Error ? e.name : "unknown", (e as { status?: number }).status ?? "");
    return json(502, { error: "L'agent n'a pas répondu. Cet appel n'est pas décompté, réessaie." });
  }
}
