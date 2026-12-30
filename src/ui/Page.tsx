import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { NETWORK_LABEL, type Post, type Story } from "../../shared/types";
import { marks } from "../lib/marks";
import { useApp } from "./app";
import { WriteButton } from "./actions";

export const longDate = (s: string | Date) => { const d = new Date(s).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }); return d[0]!.toUpperCase() + d.slice(1); };
export const firstLine = (p: Post) => p.text.split("\n").find((l) => l.trim())?.replace(/^(visuel \d+\s*:|\([^)]*\))\s*/i, "") ?? "";

export const Marked = ({ text, highlights }: { text: string; highlights: string[] | undefined }) =>
  <>{marks(text, highlights).map((m, i) => m.on ? <mark key={i}>{m.text}</mark> : m.text)}</>;

/** Une page réglée du carnet, avec sa marge rouge. */
export const Sheet = ({ date, children }: { date: string; children: ReactNode }) =>
  <section className="sheet" aria-label={date}><p className="date">{date}</p>{children}</section>;

export function StoryPage({ story, tools }: { story: Story; tools?: boolean }) {
  const { data, account, run, busy } = useApp();
  const [edit, setEdit] = useState<Story | null>(null);
  const [armed, setArmed] = useState(false);
  const posts = data.posts.filter((p) => p.story_id === story.id && p.status !== "refused");
  const save = async () => {
    const { title, story: text, result, lesson } = edit!;
    if (await run("story", async () => { await account.store.update("stories", story.id, { title: title.trim(), story: text.trim(), result, lesson }); return true; })) setEdit(null);
  };
  if (edit) return <Sheet date={longDate(story.created_at)}><form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    {([["title", "Titre de la page", 160], ["story", "Ce qui s'est passé", 8000], ["result", "Résultat ou chiffre", 1000], ["lesson", "Ce que tu en retiens", 1000]] as const).map(([k, l, max]) => <div key={k}><label htmlFor={`st_${k}`}>{l}</label>
      {k === "story" ? <textarea id={`st_${k}`} rows={7} required maxLength={max} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /> : <input id={`st_${k}`} required={k === "title"} maxLength={max} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />}</div>)}
    <div className="row"><button className="btn main" disabled={!!busy}>Enregistrer</button><button type="button" className="btn" onClick={() => setEdit(null)}>Annuler</button></div></form></Sheet>;
  return <Sheet date={longDate(story.created_at)}>
    <h2>{story.title}</h2>
    <p className="ink"><Marked text={story.story} highlights={story.highlights} /></p>
    {story.lesson && !story.story.includes(story.lesson) && <p className="ink">{story.lesson}</p>}
    <p className="margin-note">{story.note || (posts.length ? "Celle-là a déjà servi !" : "Ça, c'est un post !")}</p>
    <div className="row">{posts.length ? <Link className="btn" to="/posts">Voir ses {posts.length} texte{posts.length > 1 && "s"}</Link> : <WriteButton story={story} main />}
      {tools && <><button className="btn ghost" onClick={() => setEdit(story)}>Modifier</button>
        <button className="btn ghost" disabled={!!busy} onBlur={() => setArmed(false)} onClick={() => armed ? run("del", () => account.store.remove("stories", story.id)) : setArmed(true)}>{armed ? "Confirmer : arracher la page" : "Arracher la page"}</button></>}</div>
  </Sheet>;
}

export const Sticky = ({ p }: { p: Post }) => <Link to="/posts" className={`sticky ${p.network}`}><b>{NETWORK_LABEL[p.network]}</b><span>{firstLine(p)}</span></Link>;

/** Bâtons comptés à la main : pleins pour ce qui est fait, pâles pour ce qui reste. */
export function Tally({ label, n, goal }: { label: string; n: number; goal: number }) {
  const total = Math.max(n, goal);
  return <div className="tally"><span>{label}</span>
    <svg viewBox={`0 0 ${total * 18 + 6} 34`} height="34" role="img" aria-label={`${n} sur ${goal}`}>{Array.from({ length: total }, (_, i) => <path key={i} className={i < n ? "on" : ""} d={`M${10 + i * 18} 5q${i % 2 ? 2 : -2} 12 ${i % 2 ? -2 : 2} 24`} />)}</svg>
    <b>{n} sur {goal}</b></div>;
}
