import { Link } from "react-router";
import type { Profile } from "../../shared/types";
import { today } from "../lib/agent";
import { useApp } from "./app";
import { AskButton, QuestionCard } from "./Interview";
import { WriteButton } from "./Stories";

const s = (n: number) => (n > 1 ? "s" : "");

export function TodayPage({ profile }: { profile: Profile }) {
  const { data } = useApp();
  const t = today(data, profile);
  return <><h1>{new Date().getHours() < 18 ? "Bonjour" : "Bonsoir"} {profile.name}</h1>
    {t.next === "answer" ? <QuestionCard key={t.open!.id + t.open!.turns.length} q={t.open!} /> : <section className="ask">
      {t.next === "review" && <><h2>{t.toReview.length} texte{s(t.toReview.length)} attend{t.toReview.length > 1 && "ent"} ton avis.</h2><Link className="btn main" to="/posts">Valider</Link></>}
      {t.next === "publish" && <><h2>Un texte approuvé est prêt à partir.</h2><Link className="btn main" to="/posts">Copier et publier</Link></>}
      {t.next === "write" && <><h2>« {t.unused[0]!.title} » ferait un bon post.</h2><WriteButton story={t.unused[0]!} main /></>}
      {t.next === "ask" && <><h2>{data.stories.length ? "Une nouvelle histoire à raconter ?" : "Commençons par une première question."}</h2><AskButton /></>}
      {t.next === "rest" && <><h2>Objectif de la semaine atteint. Tu peux souffler.</h2><AskButton label="Une question quand même" /></>}
    </section>}
    <section className="week"><h2>Ta semaine</h2>
      <Bar label="Posts publiés" n={t.published} goal={t.goalPosts} /><Bar label="Questions répondues" n={t.answered} goal={t.goalQuestions} /></section>
    <section><h2>Le trajet de tes idées</h2><ol className="flow">
      {[["/histoires", data.stories.length, "Histoires"], ["/posts", t.toReview.length, "À valider"], ["/posts", t.toPublish.length, "À publier"], ["/posts", data.posts.filter((p) => p.status === "published").length, "Publiés"]].map(([to, n, l]) => <li key={l}><Link to={String(to)}><b>{n}</b>{l}</Link></li>)}</ol></section>
  </>;
}
function Bar({ label, n, goal }: { label: string; n: number; goal: number }) {
  return <div className="bar"><span>{label}</span><progress value={Math.min(n, goal)} max={goal} aria-label={label} /><b>{n} sur {goal}</b></div>;
}
