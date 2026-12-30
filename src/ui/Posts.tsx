import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { NETWORK_LABEL, hasHole, type Network, type Post } from "../../shared/types";
import { useApp } from "./app";
import { Preview } from "./Preview";

const OPEN: Record<Network, string> = { linkedin: "https://www.linkedin.com/feed/", instagram: "https://www.instagram.com/", tiktok: "https://www.tiktok.com/upload", facebook: "https://www.facebook.com/" };
const TABS = [["new", "À relire"], ["approved", "À publier"], ["published", "Publiés"], ["refused", "Raturés"]] as const;
const date = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "");

export function PostsPage() {
  const { data } = useApp();
  const [params, setParams] = useSearchParams();
  const picked = TABS.find(([k]) => k === params.get("voir"))?.[0];
  const setTab = (k: string) => setParams({ voir: k }, { replace: true });
  const n = (s: string) => data.posts.filter((p) => p.status === s).length;
  const tab = picked ?? (n("new") || !n("approved") ? "new" : "approved");
  const list = data.posts.filter((p) => p.status === tab);
  return <><h1>Tes posts</h1>
    <div className="tabs" role="group" aria-label="Filtrer">{TABS.map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l} <span>{n(k)}</span></button>)}</div>
    {!list.length && <p className="empty">{tab === "new" ? <>Rien à relire. <Link to="/carnet">Choisis une page de ton carnet</Link> à transformer.</> : tab === "approved" ? "Rien à publier. Garde un texte pour le retrouver ici." : tab === "published" ? "Tes posts publiés s'afficheront ici." : "Aucune rature."}</p>}
    <div className="posts">{list.map((p) => tab === "new" ? <Review key={p.id + p.text} p={p} /> : <Card key={p.id} p={p} />)}</div></>;
}

function Head({ p }: { p: Post }) { return <header><b className={`net ${p.network}`}>{NETWORK_LABEL[p.network]}</b><span>{p.title}</span></header>; }

function Review({ p }: { p: Post }) {
  const { agent, run, busy, notify } = useApp();
  const [text, setText] = useState(p.text);
  const [mode, setMode] = useState<"fix" | "no" | null>(null);
  const [editing, setEditing] = useState(false);
  const [why, setWhy] = useState("");
  const [rule, setRule] = useState(false);
  const id = `p_${p.id}`;
  const approve = async () => { if (await run("approve", async () => { await agent.approve(p, text); return true; })) notify("Gardé. Il t'attend dans « À publier »."); };
  const decide = async () => {
    const no = mode === "no";
    if (await run(`decide:${p.id}`, async () => { await (no ? agent.refuse(p, why.trim(), rule) : agent.fix(p, text, why.trim(), rule)); return true; })) notify(no ? "Raturé, c'est noté." : "Corrigé.");
  };
  return <article className={`post ${p.network}`}><Head p={p} />
    {editing ? <><label className="sr" htmlFor={id}>Texte pour {NETWORK_LABEL[p.network]}</label>
    <textarea id={id} autoFocus rows={11} maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} /></> : <Preview post={p} text={text} />}
    <p className="hint">{[...text].length} caractères{text !== p.text && " · modifié, enregistré quand tu gardes le texte"}</p>
    {hasHole(text) && <p className="error">Il reste un trou entre crochets. Complète-le avant de le garder.</p>}
    {mode ? <form className="why" onSubmit={(e) => { e.preventDefault(); if (why.trim()) void decide(); }}>
      <label htmlFor={`${id}_w`}>{mode === "no" ? "Pourquoi tu le ratures ?" : "Qu'est-ce qu'il faut changer ?"}</label>
      {mode === "fix" && <div className="row">{["Plus court", "Sans question à la fin"].map((x) => <button key={x} type="button" className="chip" onClick={() => setWhy(x)}>{x}</button>)}</div>}
      <input id={`${id}_w`} autoFocus maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} />
      <label className="check"><input type="checkbox" checked={rule} onChange={(e) => setRule(e.target.checked)} /> En faire une règle pour tous mes posts</label>
      <div className="row"><button className="btn main" disabled={!why.trim() || !!busy}>{busy === `decide:${p.id}` ? "Un instant…" : mode === "no" ? "Raturer" : "Corriger"}</button><button type="button" className="btn" onClick={() => setMode(null)}>Annuler</button></div></form>
      : <div className="row"><button className="btn main" disabled={!!busy || !text.trim() || hasHole(text)} onClick={approve}>Garder ce texte</button><button className="btn" onClick={() => setEditing(!editing)}>{editing ? "Voir l'aperçu" : "Modifier"}</button><button className="btn" onClick={() => setMode("fix")}>Demander une correction</button><button className="btn ghost" onClick={() => setMode("no")}>Raturer</button></div>}
  </article>;
}

function Card({ p }: { p: Post }) {
  const { agent, run, busy, notify } = useApp();
  const copy = async () => { try { await navigator.clipboard.writeText(p.text); notify("Texte copié."); } catch { notify("Copie bloquée par le navigateur. Sélectionne le texte à la main."); } };
  return <article className={`post ${p.network}`}><Head p={p} /><Preview post={p} text={p.text} />
    {p.status === "refused" && <p className="hint">Motif : {p.reason}</p>}
    {p.status === "published" && <p className="hint">Publié le {date(p.published_at)}</p>}
    {p.status === "approved" && <div className="row"><button className="btn main" onClick={copy}>Copier</button><a className="btn" href={OPEN[p.network]} target="_blank" rel="noopener noreferrer">Ouvrir {NETWORK_LABEL[p.network]}</a>
      <button className="btn" disabled={!!busy} onClick={async () => { if (await run("publish", async () => { await agent.publish(p); return true; })) notify("Bravo, un post de plus."); }}>C'est publié</button></div>}
    {(p.status === "approved" || p.status === "refused") && <button className="btn ghost" disabled={!!busy} onClick={() => run("reopen", () => agent.reopen(p))}>Remettre à relire</button>}
  </article>;
}
