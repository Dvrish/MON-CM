import type { Network, Post } from "../../shared/types";
import type { AiOutput, AiRequest, AiTask } from "../../shared/ai";
import { JOBS } from "./adapt";
import { numbers } from "./marks";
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

const ANYONE = [
  "Qu'est-ce que tu sais faire aujourd'hui que tu ne savais pas faire il y a un an ?",
  "Quel compliment t'a le plus marqué cette année, et pour quel travail ?",
  "Sur quoi es-tu en désaccord avec la plupart des gens de ton métier ?",
];
const BY_JOB: Record<string, string[]> = {
  salarie: ["Quel problème as-tu réglé au travail sans que personne ne le remarque ?", "Quel projet a changé grâce à une idée à toi ? Qu'est-ce que tu as fait, précisément ?"],
  independant: ["Quel imprévu as-tu réglé sans que le client s'en rende compte ?", "Raconte le client que tu as failli refuser. Qu'est-ce qui s'est passé ensuite ?"],
  entreprise: ["Quelle décision difficile as-tu prise pour ton équipe ces derniers mois ?", "Quel a été ton tout premier client, et comment tu l'as trouvé ?"],
  etudiant: ["Quel projet as-tu mené jusqu'au bout alors que tu débutais ? Quel était ton rôle ?", "Qu'est-ce que ton stage ou ton premier poste t'a appris que l'école ne disait pas ?"],
  createur: ["Quelle création t'a demandé le plus de tentatives ? Combien, et pourquoi ?", "Quel message d'un abonné as-tu gardé en mémoire ?"],
};

const sentences = (s: string) => s.split(/(?<=[.!?…])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
const short = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, s.lastIndexOf(" ", n))}…`);
const QUESTION: Record<string, string> = { "Trouver des clients": "Et toi, tu aurais fait comment ?", "Trouver un emploi": "Quelle expérience t'a appris la même chose ?", "Faire grandir ma communauté": "Raconte-moi la tienne en commentaire." };

/** Démo hors connexion : réorganise les phrases de la personne, sans IA et sans rien ajouter. */
export function template(network: Network, s: { title: string; story: string; lesson: string }, goal: string): string {
  const all = sentences(s.story);
  const at = Math.max(0, all.findIndex((x) => /\d/.test(x) && x.length <= 160)); // l'accroche : la phrase chiffrée
  const hook = all[at] ?? s.title, rest = all.filter((_, i) => i !== at);
  const end = QUESTION[goal] ?? "Et toi, qu'est-ce que tu en penses ?";
  const lesson = s.lesson && !s.story.includes(s.lesson) ? s.lesson : "";
  switch (network) {
    case "linkedin": {
      const paras: string[] = [];
      for (let i = 0; i < rest.length; i += 2) paras.push(rest.slice(i, i + 2).join(" "));
      return [hook, ...paras, lesson, end].filter(Boolean).join("\n\n");
    }
    case "instagram":
      return [hook, ...rest].slice(0, 4).map((x, i) => `Visuel ${i + 1} : « ${short(x, 70)} »`).concat(`Visuel ${Math.min(all.length, 4) + 1} : « ${end} »`).join("\n") + `\n\nLégende : ${short([lesson || rest[0] || hook, end].join(" "), 380)}`;
    case "tiktok":
      return [`(face caméra) ${hook}`, ...rest.slice(0, 4).map((x, i) => `${i % 2 ? "(face caméra)" : "(plan de coupe)"} ${x}`), lesson && `(face caméra) ${lesson}`, `(face caméra) ${end}`].filter(Boolean).join("\n");
    case "facebook":
      return [short([hook, ...rest].join(" "), 520), end].join("\n\n");
  }
}

export class DemoAi implements Ai {
  constructor(private data: () => Promise<Data>) {}
  async run<T extends AiTask>(req: Extract<AiRequest, { task: T }>): Promise<AiOutput[T]> {
    return (await this.answer(req)) as AiOutput[T];
  }
  private async answer(req: AiRequest): Promise<AiOutput[AiTask]> {
    const d = await this.data();
    if (req.task === "question") {
      const asked = new Set(d.questions.flatMap((q) => q.turns.map((t) => t.q)));
      const job = JOBS.find((j) => j.label === d.profile?.job)?.id ?? "independant";
      const list = [...BY_JOB[job]!, ...ANYONE, ...Object.values(BY_JOB).flat()];
      const days = d.questions.length + 1;
      return { question: list.find((q) => !asked.has(q)) ?? `Qu'est-ce qui t'a surpris dans ton travail cette semaine ? (question ${days})` };
    }
    if (req.task === "answer") {
      const q = d.questions.find((x) => x.id === req.question_id)!;
      const vague = req.answer.length < 40;
      const story = q.turns.map((t, i) => (i === q.turns.length - 1 ? req.answer : t.a)).filter(Boolean).join("\n");
      const s = sentences(story);
      return { vague, followup: vague ? "Donne-moi un détail concret : c'était quand, quel était ton rôle, ou combien de personnes ?" : "", title: short(sentences(req.answer)[0]!.replace(/[.!?…]+$/, ""), 60), story, highlights: numbers(story), note: numbers(story).length ? "Garde ce chiffre, il accroche !" : "Ça, c'est un post !", result: "", lesson: s.find((x) => /\b(depuis|appris|retiens|maintenant)\b/i.test(x)) ?? "" };
    }
    if (req.task === "draft") {
      const s = d.stories.find((x) => x.id === req.story_id)!;
      return { ready: true, question: "", items: d.profile!.networks.map((n) => ({ network: n, text: template(n, s, d.profile!.goal) })) };
    }
    return { text: demoFix(d.posts.find((x) => x.id === req.post_id)!, req.ask) };
  }
}

function demoFix(p: Post, ask: string): string {
  const parts = p.text.split("\n\n");
  let out = p.text;
  if (/court/i.test(ask)) out = parts.length > 3 ? parts.filter((_, i) => i !== parts.length - 2).join("\n\n") : parts.map((x) => sentences(x).slice(0, 2).join(" ")).join("\n\n");
  else if (/question/i.test(ask)) out = parts.map((x) => sentences(x).filter((s) => !s.endsWith("?")).join(" ")).filter(Boolean).join("\n\n");
  else throw new Error("Sans IA, la démo ne sait faire que « plus court » et « sans question ». Tu peux aussi modifier le texte toi-même.");
  if (out.trim() && out !== p.text) return out;
  throw new Error("Rien à changer pour cette demande.");
}
