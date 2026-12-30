import { Link } from "react-router";
import type { Profile } from "../../shared/types";
import { today } from "../lib/agent";
import { useApp } from "./app";
import { AskButton, QuestionForm } from "./actions";
import { Sheet, Sticky, StoryPage, Tally, longDate } from "./Page";

/** La page du jour : à gauche ce qui s'est passé, à droite ce qu'on en fait. */
export function TodayPage({ profile }: { profile: Profile }) {
  const { data } = useApp();
  const t = today(data, profile), now = new Date();
  const fresh = data.stories.find((s) => new Date(s.created_at).toDateString() === now.toDateString()) ?? t.unused[0];
  return <><h1>{now.getHours() < 18 ? "Bonjour" : "Bonsoir"} {profile.name}</h1>
    <div className="spread">
      {t.open ? <Sheet date={longDate(now)}><QuestionForm key={t.open.id + t.open.turns.length} q={t.open} /></Sheet>
        : fresh ? <StoryPage key={fresh.id} story={fresh} />
        : <Sheet date={longDate(now)}><h2>{t.next === "rest" ? "Semaine bien remplie. Tu peux souffler." : data.stories.length ? "Une nouvelle page blanche." : "Ta première page est blanche."}</h2>
          <p className="ink">Une question, quelques lignes, et ton CM surligne ce qui mérite un post.</p><div><AskButton /></div></Sheet>}
      <section className="desk"><h2>Ce qu'on en fait</h2>
        {t.toReview.slice(0, 3).map((p) => <Sticky key={p.id} p={p} />)}
        {t.toReview.length > 0 && <Link className="btn main" to="/posts">Relire {t.toReview.length > 1 ? `les ${t.toReview.length} textes` : "ce texte"}</Link>}
        {t.toPublish.length > 0 && <p><Link to="/posts?voir=approved">{t.toPublish.length} texte{t.toPublish.length > 1 && "s"} prêt{t.toPublish.length > 1 && "s"} à publier</Link></p>}
        {!t.toReview.length && !t.toPublish.length && <p className="hint">Les textes tirés de tes pages se collent ici.</p>}
        <div className="week"><h3>Ta semaine</h3><Tally label="Posts publiés" n={t.published} goal={t.goalPosts} /><Tally label="Pages remplies" n={t.answered} goal={t.goalQuestions} /></div>
        {!t.open && fresh && <div><AskButton plain label="Tourner la page : nouvelle question" /></div>}
      </section>
    </div></>;
}
