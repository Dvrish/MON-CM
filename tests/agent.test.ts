import { beforeEach, expect, test } from "vitest";
import { Agent, today } from "../src/lib/agent";
import { DemoAi, type Ai } from "../src/lib/ai";
import { rhythm, startingProfile, suggestedNetworks } from "../src/lib/adapt";
import { LocalStore } from "../src/lib/store";
import { hasHole, type Profile } from "../shared/types";

let store: LocalStore, agent: Agent;
const profile: Profile = { user_id: "demo", name: "Awa", ...startingProfile({ job: "independant", goal: "Trouver des clients", networks: ["linkedin", "instagram"], hours: 3 }) };
beforeEach(async () => {
  const m = new Map<string, string>();
  store = new LocalStore({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) });
  await store.saveProfile(profile);
  agent = new Agent(store, new DemoAi(() => store.load()), "demo");
});
const LONG = "En mars, j'ai repris un chantier en retard et je l'ai livré en 12 jours avec deux collègues.";

test("parcours complet : question, relance unique, histoire, textes, validation, publication", async () => {
  expect(today(await store.load(), profile).next).toBe("ask");
  await agent.newQuestion();
  let d = await store.load();
  expect(today(d, profile).next).toBe("answer");
  expect(await agent.answer(d.questions[0]!, undefined, "bof")).toBe("followup");
  d = await store.load();
  expect(await agent.answer(d.questions[0]!, undefined, "oui")).toBe("saved"); // jamais deux relances
  d = await store.load();
  expect(d.stories).toHaveLength(1);
  expect(d.stories[0]!.note).not.toBe("");
  expect(today(d, profile).next).toBe("write");
  expect(await agent.draft(d.stories[0]!, false)).toBe("written");
  d = await store.load();
  expect(d.posts.map((p) => p.network).sort()).toEqual(["instagram", "linkedin"]);
  expect(today(d, profile).next).toBe("review");
  await expect(agent.approve(d.posts[0]!, "On était [nombre à compléter]")).rejects.toThrow(/trou/);
  await agent.refuse(d.posts[0]!, "Trop long", true);
  await agent.approve(d.posts[1]!, "Texte final");
  d = await store.load();
  expect(d.rules.map((r) => r.text)).toEqual(["Trop long"]);
  expect(today(d, profile).next).toBe("publish");
  await agent.publish(d.posts.find((p) => p.status === "approved")!);
  expect(today(await store.load(), profile).published).toBe(1);
});

test("sans matière, l'agent pose une question au lieu d'écrire", async () => {
  await store.insert("stories", { id: "s", user_id: "demo", title: "Le salon", story: "C'était bien", result: "", lesson: "", highlights: [], note: "", created_at: "2026-01-01" });
  const ai = { run: async () => ({ ready: false, question: "Ton rôle ?", items: [] }) } as unknown as Ai;
  const a = new Agent(store, ai, "demo");
  const s = (await store.load()).stories[0]!;
  expect(await a.draft(s, true)).toBe("blocked");
  expect(await a.draft(s, false)).toBe("question");
  const d = await store.load();
  expect(d.posts).toEqual([]);
  expect(d.questions[0]).toMatchObject({ story_id: "s", turns: [{ q: "Ton rôle ?", a: null }] });
  await agent.answer(d.questions[0]!, s, LONG); // complète l'histoire, n'en crée pas une autre
  expect((await store.load()).stories).toHaveLength(1);
  expect((await store.load()).stories[0]!.story).toContain("12 jours");
  expect((await store.load()).stories[0]!.highlights).toContain("12 jours");
});

test("une question passée n'est pas reposée", async () => {
  await agent.newQuestion();
  const q = (await store.load()).questions[0]!;
  await agent.skip(q);
  await agent.newQuestion();
  expect((await store.load()).questions[0]!.turns[0]!.q).not.toBe(q.turns[0]!.q);
});

test("le profil s'adapte aux réponses", () => {
  expect(rhythm(1).postsPerWeek).toBeLessThan(rhythm(5).postsPerWeek);
  expect(suggestedNetworks("createur", "Trouver des clients")[0]).toBe("instagram");
  expect(suggestedNetworks("salarie", "Trouver un emploi")[0]).toBe("linkedin");
});
test("détection des trous", () => {
  expect(hasHole("On était [nombre à compléter]")).toBe(true);
  expect(hasHole("Un mot [sic] entre crochets")).toBe(false);
});
