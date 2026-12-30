import type { Post, Profile, Question, Story } from "../../shared/types";
import { hasHole } from "../../shared/types";
import type { Ai } from "./ai";
import type { Data, Store } from "./store";
import { rhythm } from "./adapt";

const id = () => crypto.randomUUID();
const clean = (h: string[]) => [...new Set(h.map((x) => x.trim().slice(0, 160)).filter(Boolean))].slice(0, 6);
const now = () => new Date().toISOString();

/** Les étapes de l'agent. L'interview passe toujours avant l'écriture. */
export class Agent {
  constructor(private store: Store, private ai: Ai, private userId: string) {}

  private async open(q: string, story_id: string | null = null) {
    const row: Question = { id: id(), user_id: this.userId, turns: [{ q, a: null }], status: "open", followed: false, story_id, created_at: now() };
    await this.store.insert("questions", row);
  }
  async newQuestion() {
    const { question } = await this.ai.run<"question">({ task: "question" });
    await this.open(question);
  }
  skip(q: Question) { return this.store.update("questions", q.id, { status: "skipped" }); }

  /** Renvoie "followup" si l'agent a besoin d'une précision (une seule fois), sinon "saved". */
  async answer(q: Question, story: Story | undefined, answer: string): Promise<"followup" | "saved"> {
    const r = await this.ai.run<"answer">({ task: "answer", question_id: q.id, answer });
    const turns = q.turns.map((t, i) => (i === q.turns.length - 1 ? { ...t, a: answer } : t));
    if (r.vague && r.followup && !q.followed) {
      await this.store.update("questions", q.id, { turns: [...turns, { q: r.followup, a: null }], followed: true });
      return "followup";
    }
    let story_id = story?.id ?? null;
    if (story) {
      await this.store.update("stories", story.id, { story: `${story.story}\n${r.story || answer}`.slice(0, 8000), result: story.result || r.result.slice(0, 1000), lesson: story.lesson || r.lesson.slice(0, 1000), highlights: clean([...(story.highlights ?? []), ...r.highlights]), note: r.note.slice(0, 160) || story.note });
    } else {
      story_id = id();
      await this.store.insert("stories", { id: story_id, user_id: this.userId, title: (r.title || "Mon histoire").slice(0, 160), story: (r.story || answer).slice(0, 8000), result: r.result.slice(0, 1000), lesson: r.lesson.slice(0, 1000), highlights: clean(r.highlights), note: r.note.slice(0, 160), created_at: now() });
    }
    await this.store.update("questions", q.id, { turns, status: "done", story_id });
    return "saved";
  }

  /** Écrit un texte par réseau, ou pose la question qui manque. */
  async draft(story: Story, hasOpenQuestion: boolean): Promise<"written" | "question" | "blocked"> {
    const r = await this.ai.run<"draft">({ task: "draft", story_id: story.id });
    const items = r.items.filter((i) => i.text.trim());
    if (!r.ready || !items.length) {
      if (hasOpenQuestion) return "blocked";
      await this.open(r.question || `Sur « ${story.title} », quel était ton rôle exact ?`, story.id);
      return "question";
    }
    for (const i of items) {
      const post: Post = { id: id(), user_id: this.userId, story_id: story.id, title: story.title, network: i.network, text: i.text.slice(0, 10000), status: "new", reason: "", created_at: now(), decided_at: null, published_at: null };
      await this.store.insert("posts", post);
    }
    return "written";
  }

  async approve(p: Post, text: string) {
    if (!text.trim()) throw new Error("Le texte est vide.");
    if (hasHole(text)) throw new Error("Il reste un trou entre crochets. Complète-le avant de garder le texte.");
    await this.store.update("posts", p.id, { text, status: "approved", decided_at: now() });
  }
  async refuse(p: Post, reason: string, asRule: boolean) {
    await this.store.update("posts", p.id, { status: "refused", reason, decided_at: now() });
    if (asRule) await this.addRule(reason);
  }
  async fix(p: Post, text: string, ask: string, asRule: boolean) {
    if (text !== p.text) await this.store.update("posts", p.id, { text });
    const r = await this.ai.run<"fix">({ task: "fix", post_id: p.id, ask });
    if (!r.text.trim()) throw new Error("La correction est vide. Réessaie.");
    await this.store.update("posts", p.id, { text: r.text });
    if (asRule) await this.addRule(ask);
  }
  reopen(p: Post) { return this.store.update("posts", p.id, { status: "new", decided_at: null }); }
  publish(p: Post) { return this.store.update("posts", p.id, { status: "published", published_at: now() }); }
  addRule(text: string) { return this.store.insert("rules", { id: id(), user_id: this.userId, text: text.slice(0, 500), created_at: now() }); }
}

export interface Today {
  open?: Question; toReview: Post[]; toPublish: Post[]; unused: Story[];
  published: number; answered: number; goalPosts: number; goalQuestions: number;
  next: "answer" | "review" | "publish" | "write" | "ask" | "rest";
}

const startOfWeek = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

/** Une seule prochaine action, selon l'état du compte et le rythme choisi. */
export function today(d: Data, profile: Profile, at = new Date()): Today {
  const week = startOfWeek(at).getTime();
  const since = (s: string | null) => !!s && new Date(s).getTime() >= week;
  const used = new Set(d.posts.map((p) => p.story_id));
  const r = {
    open: d.questions.find((q) => q.status === "open"),
    toReview: d.posts.filter((p) => p.status === "new"),
    toPublish: d.posts.filter((p) => p.status === "approved"),
    unused: d.stories.filter((s) => !used.has(s.id)),
    published: d.posts.filter((p) => since(p.published_at)).length,
    answered: d.questions.filter((q) => q.status === "done" && since(q.created_at)).length,
    goalPosts: profile.posts_per_week, goalQuestions: rhythm(profile.hours).questionsPerWeek,
  };
  const next = r.open ? "answer" : r.toReview.length ? "review" : r.toPublish.length ? "publish"
    : r.unused.length && r.published < r.goalPosts ? "write"
    : r.answered < r.goalQuestions || r.published < r.goalPosts ? "ask" : "rest";
  return { ...r, next };
}
