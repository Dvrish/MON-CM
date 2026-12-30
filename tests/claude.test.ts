import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, expect, test } from "vitest";
import { realDeps } from "../server/deps";

/** Faux serveur Claude : vérifie la forme de la requête, sans clé ni dépense. */
let server: Server, seen: any, reply: { stop_reason: string; text: string };
beforeAll(async () => {
  server = createServer((req, res) => {
    let b = ""; req.on("data", (c) => (b += c)).on("end", () => {
      seen = { url: req.url, beta: req.headers["anthropic-beta"], body: JSON.parse(b) };
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: reply.text }], stop_reason: reply.stop_reason, usage: { input_tokens: 1, output_tokens: 1 } }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  Object.assign(process.env, { SUPABASE_URL: "http://localhost:1", SUPABASE_SERVICE_ROLE_KEY: "test", ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}` });
});
afterAll(() => void server.close());

test("envoie un schéma strict et relit la réponse", async () => {
  reply = { stop_reason: "end_turn", text: JSON.stringify({ ready: true, question: "", items: [{ network: "linkedin", text: "Bonjour" }] }) };
  expect((await realDeps().ask("draft", "consigne")).items[0]!.text).toBe("Bonjour");
  expect(seen.url).toContain("/v1/messages");
  expect(seen.body).toMatchObject({ model: "claude-opus-5-6", fallbacks: "default", output_config: { effort: "medium", format: { type: "json_schema" } } });
  expect(seen.beta).toContain("server-side-fallback");
});
test("rejette une réponse refusée ou coupée", async () => {
  reply = { stop_reason: "refusal", text: JSON.stringify({ question: "x" }) };
  await expect(realDeps().ask("question", "consigne")).rejects.toThrow(/refusal/);
});
