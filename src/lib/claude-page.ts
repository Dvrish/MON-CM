import { z } from "zod";
import { OUTPUT, SYSTEM, buildPrompt, type AiContext, type AiOutput, type AiRequest, type AiTask } from "../../shared/ai";
import type { Ai } from "./ai";
import type { Data } from "./store";

type Sample = { json(input: string, opts: { cache: false }): Promise<unknown> };
interface ClaudePage { use(name: "sample"): Promise<Sample | null> }

/** La même agent que sur le serveur, mais exécutée par le compte Claude de la personne qui ouvre la page. */
export class PageAi implements Ai {
  constructor(private sample: Sample, private data: () => Promise<Data>) {}
  async run<T extends AiTask>(req: Extract<AiRequest, { task: T }>): Promise<AiOutput[T]> {
    const d = await this.data(), r = req as AiRequest;
    const question = r.task === "answer" ? d.questions.find((q) => q.id === r.question_id) : undefined;
    const story_id = r.task === "draft" ? r.story_id : question?.story_id;
    const ctx: AiContext = { profile: d.profile!, stories: d.stories.slice(0, 40), rules: d.rules, questions: d.questions.slice(0, 40), question, story: d.stories.find((s) => s.id === story_id), post: r.task === "fix" ? d.posts.find((p) => p.id === r.post_id) : undefined };
    const prompt = `${SYSTEM}\n\n${buildPrompt(r, ctx)}\n\nRéponds uniquement en JSON conforme à ce schéma :\n${JSON.stringify(z.toJSONSchema(OUTPUT[req.task]))}`;
    try {
      return OUTPUT[req.task].parse(await this.sample.json(prompt, { cache: false })) as AiOutput[T];
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "not_granted") throw new Error("Autorise l'IA pour cette page, puis réessaie.");
      if (code === "rate_limited") throw new Error("Trop de demandes d'un coup. Attends une minute et réessaie.");
      throw new Error("L'agent n'a pas répondu correctement. Réessaie.");
    }
  }
}

export async function pageAi(data: () => Promise<Data>): Promise<Ai | null> {
  const claude = (window as unknown as { claude?: ClaudePage }).claude;
  const sample = await claude?.use?.("sample").catch(() => null);
  return sample ? new PageAi(sample, data) : null;
}
