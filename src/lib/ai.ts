import { NETWORK_LABEL, type Network } from "../../shared/types";
import type { AiOutput, AiRequest, AiTask } from "../../shared/ai";
import type { Data } from "./store";

export interface Ai { run<T extends AiTask>(req: Extract<AiRequest, { task: T }>): Promise<AiOutput[T]> }

export class ServerAi implements Ai {
  constructor(private token: () => Promise<string>) {}
  async run<T extends AiTask>(req: Extract<AiRequest, { task: T }>): Promise<AiOutput[T]> {
    let res: Response;
    try {
      res = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${await this.token()}` }, body: JSON.stringify(req) });
    } catch { throw new Error("Pas de connexion. Réessaie quand le réseau revient."); }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error ?? "L'agent n'a pas répondu. Réessaie.");
    return body;
  }
}

const QUESTIONS = [
  "Raconte une fois où tu as réglé un problème au travail. Qu'est-ce que tu as fait, toi, précisément ?",
  "Quel compliment reçu cette année t'a le plus marqué, et pour quel travail ?",
  "Qu'est-ce que tu sais faire aujourd'hui que tu ne savais pas faire il y a un an ?",
  "Quel projet as-tu terminé dont tu es fier ? Combien de personnes a-t-il touchées ?",
  "Sur quoi es-tu en désaccord avec la plupart des gens de ton métier ?",
  "Quelle décision as-tu prise trop tard, et qu'est-ce que tu fais autrement depuis ?",
];

/** Mode démo : des modèles simples, sans IA, pour découvrir le parcours sans clé ni compte. */
export class DemoAi implements Ai {
  constructor(private data: () => Promise<Data>) {}
  async run<T extends AiTask>(req: Extract<AiRequest, { task: T }>): Promise<AiOutput[T]> {
    return (await this.answer(req)) as AiOutput[T];
  }
  private async answer(req: AiRequest): Promise<AiOutput[AiTask]> {
    const d = await this.data();
    if (req.task === "question") {
      const asked = new Set(d.questions.flatMap((q) => q.turns.map((t) => t.q)));
      return { question: QUESTIONS.find((q) => !asked.has(q)) ?? `Qu'est-ce qui t'a surpris dans ton travail cette semaine ? (${d.questions.length + 1})` };
    }
    if (req.task === "answer") {
      const q = d.questions.find((x) => x.id === req.question_id)!;
      const vague = req.answer.length < 40;
      const story = q.turns.map((t, i) => (i === q.turns.length - 1 ? req.answer : t.a)).filter(Boolean).join("\n");
      const first = story.split(/[.!?\n]/)[0]!.trim();
      return { vague, followup: vague ? "Tu peux donner un détail concret : quand c'était, ton rôle, ou un chiffre ?" : "", title: first.slice(0, 70) || "Mon histoire", story, result: story.match(/[^.!?\n]*\d[^.!?\n]*/)?.[0]?.trim() ?? "", lesson: "" };
    }
    if (req.task === "draft") {
      const s = d.stories.find((x) => x.id === req.story_id)!;
      const text: Record<Network, string> = {
        linkedin: `${s.title}.\n\n${s.story}${s.result && !s.story.includes(s.result) ? `\n\n${s.result}.` : ""}${s.lesson ? `\n\nCe que j'en retiens : ${s.lesson}` : ""}\n\nEt toi, ça t'est déjà arrivé ?`,
        instagram: `Visuel 1 : « ${s.title} » (photo de toi en situation)\nVisuel 2 : le contexte en une phrase\nVisuel 3 : ${s.result || "ce que tu as fait"}\nVisuel 4 : ta question à la communauté\n\nLégende : ${s.story.slice(0, 300)}`,
        tiktok: `(face caméra) ${s.title}.\n(plan de coupe) ${s.story.slice(0, 350)}\n(face caméra) Et toi, tu aurais fait quoi ?`,
        facebook: `${s.story.slice(0, 450)}\n\nVous auriez fait comment, vous ?`,
      };
      return { ready: true, question: "", items: d.profile!.networks.map((n) => ({ network: n, text: text[n] })) };
    }
    const p = d.posts.find((x) => x.id === req.post_id)!;
    const short = p.text.split("\n").filter((l) => l.trim());
    return { text: /court/i.test(req.ask) && short.length > 2 ? [...short.slice(0, -2), short.at(-1)].join("\n\n") : `${p.text}\n\n(Démo ${NETWORK_LABEL[p.network]} : l'agent appliquerait ici « ${req.ask} ».)` };
  }
}
