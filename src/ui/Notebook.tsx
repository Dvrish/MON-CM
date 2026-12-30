import { Link, useParams } from "react-router";
import { useApp } from "./app";
import { AskButton } from "./actions";
import { StoryPage } from "./Page";

/** Feuilleter le carnet, une page à la fois. */
export function NotebookPage() {
  const { data } = useApp();
  const { id } = useParams();
  const pages = data.stories;
  if (!pages.length) return <><h1>Mon carnet</h1><section className="sheet"><h2>Il est encore vide.</h2><p className="ink">Chaque question à laquelle tu réponds devient une page.</p><div><AskButton /></div></section></>;
  const i = Math.max(0, pages.findIndex((s) => s.id === id)), older = pages[i + 1], newer = pages[i - 1];
  const months = new Map<string, typeof pages>();
  for (const s of pages) {
    const m = new Date(s.created_at).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    months.set(m, [...(months.get(m) ?? []), s]);
  }
  return <><h1>Mon carnet</h1>
    <div className="spread">
      <div className="stack"><StoryPage key={pages[i]!.id} story={pages[i]!} tools />
        <nav className="flip" aria-label="Tourner les pages">{older ? <Link className="btn" to={`/carnet/${older.id}`}>Page précédente</Link> : <span />}{newer ? <Link className="btn" to={`/carnet/${newer.id}`}>Page suivante</Link> : <span />}</nav></div>
      <nav className="desk" aria-label="Sommaire"><h2>Sommaire</h2>{[...months].map(([m, l]) => <div key={m}><h3>{m[0]!.toUpperCase() + m.slice(1)}</h3>
        <ul className="toc">{l.map((s) => <li key={s.id}><Link to={`/carnet/${s.id}`} aria-current={s.id === pages[i]!.id ? "page" : undefined}><span>{s.title}</span><i>{new Date(s.created_at).getDate()}</i></Link></li>)}</ul></div>)}</nav>
    </div></>;
}
