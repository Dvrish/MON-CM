import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { handleAi, type AiDeps } from "../server/ai";
import { buildPrompt, type AiContext } from "../shared/ai";

const ctx: AiContext = {
  profile: { user_id: "u", name: "Awa", job: "Indépendante", goal: "Trouver des clients", networks: ["linkedin", "tiktok"], hours: 3, pillars: [], voice: "", limits: "Ne pas citer mon client", posts_per_week: 2 },
  stories: [], questions: [], rules: [{ id: "r", user_id: "u", text: "Toujours remercier l'équipe", created_at: "" }],
  story: { id: "s", user_id: "u", title: "Le salon", story: "J'ai tenu le stand", result: "", lesson: "", highlights: [], note: "", created_at: "" },
};
let deps: { [K in keyof AiDeps]: ReturnType<typeof vi.fn> };
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  deps = { userId: vi.fn(async (t: string) => (t === "bon" ? "u" : null)), context: vi.fn(async () => ctx), consume: vi.fn(async () => true), refund: vi.fn(async () => {}), ask: vi.fn(async () => ({ question: "Q ?" })) };
});
afterEach(() => vi.restoreAllMocks());
const call = (body: unknown, token = "bon") =>
  handleAi(new Request("http://x/api/ai", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: typeof body === "string" ? body : JSON.stringify(body) }), deps as unknown as AiDeps);

test("refuse sans session valide, avant toute dépense", async () => {
  expect((await call({ task: "question" }, "faux")).status).toBe(401);
  expect(deps.consume).not.toHaveBeenCalled();
});
test("refuse une demande invalide, trop longue ou un élément d'autrui, sans décompter", async () => {
  expect((await call({ task: "pirate" })).status).toBe(400);
  expect((await call("{")).status).toBe(400);
  expect((await call("x".repeat(10_001))).status).toBe(413);
  deps.context.mockResolvedValue(null);
  expect((await call({ task: "draft", story_id: "autre" })).status).toBe(404);
  expect(deps.consume).not.toHaveBeenCalled();
});
test("s'arrête quand le quota est épuisé", async () => {
  deps.consume.mockResolvedValue(false);
  expect((await call({ task: "question" })).status).toBe(402);
  expect(deps.ask).not.toHaveBeenCalled();
});
test("rembourse l'appel quand l'IA échoue", async () => {
  deps.ask.mockRejectedValue(new Error("secret interne"));
  const r = await call({ task: "question" });
  expect(r.status).toBe(502);
  expect(await r.text()).not.toContain("secret");
  expect(deps.refund).toHaveBeenCalledWith("u");
});
test("la consigne contient les règles, les interdits et seulement les réseaux choisis", () => {
  const p = buildPrompt({ task: "draft", story_id: "s" }, ctx);
  expect(p).toContain("Toujours remercier l'équipe");
  expect(p).toContain("Ne pas citer mon client");
  expect(p).toContain("- tiktok");
  expect(p).not.toContain("- facebook");
});
