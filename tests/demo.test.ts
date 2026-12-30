import { expect, test } from "vitest";
import { NETWORKS } from "../shared/types";
import { today } from "../src/lib/agent";
import { DemoAi, template } from "../src/lib/ai";
import { PageAi } from "../src/lib/claude-page";
import { exampleData } from "../src/lib/example";

test("l'exemple montre toutes les étapes, dans la limite des réseaux choisis", () => {
  const d = exampleData();
  expect(new Set(d.posts.map((p) => p.status))).toEqual(new Set(["new", "approved", "published"]));
  expect(d.posts.every((p) => d.profile!.networks.includes(p.network))).toBe(true);
  expect(today(d, d.profile!)).toMatchObject({ next: "review", published: 1 });
});
test("les textes de démo ouvrent sur la phrase chiffrée et ne se répètent pas", () => {
  const s = { title: "T", story: "J'étais seule en cuisine. On a servi 180 couverts. Personne n'a rien su.", lesson: "" };
  const t = template("linkedin", s, "Trouver des clients");
  expect(t.startsWith("On a servi 180 couverts.")).toBe(true);
  for (const n of NETWORKS) expect(template(n, s, "").length).toBeGreaterThan(40);
  for (const x of ["seule en cuisine", "180 couverts", "rien su"]) expect(t.split(x)).toHaveLength(2);
});
test("une correction que la démo ne sait pas faire n'abîme pas le texte", async () => {
  const d = exampleData(), ai = new DemoAi(async () => d);
  expect((await ai.run<"fix">({ task: "fix", post_id: "p1", ask: "Plus court" })).text.length).toBeLessThan(d.posts[0]!.text.length);
  expect((await ai.run<"fix">({ task: "fix", post_id: "p1", ask: "Sans question à la fin" })).text).not.toContain("?");
  await expect(ai.run<"fix">({ task: "fix", post_id: "p1", ask: "Plus poétique" })).rejects.toThrow(/Sans IA/);
});
test("dans une page Claude, l'IA reçoit le dossier et sa réponse est contrôlée", async () => {
  const d = exampleData(); let prompt = "", out: unknown = { text: "ok" };
  const ai = new PageAi({ json: async (p) => { prompt = p; return out; } }, async () => d);
  expect(await ai.run<"fix">({ task: "fix", post_id: "p1", ask: "x" })).toEqual({ text: "ok" });
  expect(prompt).toContain("Ne jamais commencer par une question.");
  expect(prompt).toContain("Mes tarifs");
  out = { faux: 1 };
  await expect(ai.run<"question">({ task: "question" })).rejects.toThrow(/Réessaie/);
});
