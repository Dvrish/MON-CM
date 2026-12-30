import { useState } from "react";
import { useNavigate } from "react-router";
import type { Story } from "../../shared/types";
import { useApp } from "./app";
import { AskButton } from "./Interview";

export function WriteButton({ story, main }: { story: Story; main?: boolean }) {
  const { agent, data, run, busy, notify } = useApp();
  const go = useNavigate();
  const write = async () => {
    const r = await run(`draft:${story.id}`, () => agent.draft(story, data.questions.some((q) => q.status === "open")));
    if (r === "written") { notify("Tes textes sont prêts à valider."); go("/posts"); }
    if (r === "question") { notify("Il manque un détail : une question t'attend."); go("/interview"); }
    if (r === "blocked") notify("Il manque un détail. Réponds d'abord à la question en cours.");
  };
  return <button className={main ? "btn main" : "btn"} disabled={!!busy} onClick={write}>{busy === `draft:${story.id}` ? "J'écris…" : "En faire des posts"}</button>;
}

export function StoriesPage() {
  const { data, account, run, busy } = useApp();
  const [edit, setEdit] = useState<Story | null>(null);
  const [armed, setArmed] = useState("");
  const save = async () => { const { title, story, result, lesson, id } = edit!; if (await run("story", async () => { await account.store.update("stories", id, { title: title.trim(), story: story.trim(), result, lesson }); return true; })) setEdit(null); };
  return <><h1>Tes histoires</h1><p className="lead">Tout ce que tu as raconté. C'est la seule matière dont l'agent se sert.</p>
    {!data.stories.length && <section className="ask"><h2>Ta première histoire commence par une question.</h2><AskButton /></section>}
    <ul className="lines">{data.stories.map((s) => edit?.id === s.id
      ? <li key={s.id}><form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {([["title", "Titre", 160], ["story", "Ce qui s'est passé", 8000], ["result", "Résultat ou chiffre", 1000], ["lesson", "Ce que tu en retiens", 1000]] as const).map(([k, l, max]) => <div key={k}><label htmlFor={`st_${k}`}>{l}</label>
          {k === "story" ? <textarea id={`st_${k}`} rows={6} required maxLength={max} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /> : <input id={`st_${k}`} required={k === "title"} maxLength={max} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />}</div>)}
        <div className="row"><button className="btn main" disabled={!!busy}>Enregistrer</button><button type="button" className="btn" onClick={() => setEdit(null)}>Annuler</button></div></form></li>
      : <li key={s.id}><div><b>{s.title}</b><p>{s.story}</p>{s.result && <p><mark>{s.result}</mark></p>}{s.lesson && <p>Retenu : {s.lesson}</p>}</div>
        <div className="row"><WriteButton story={s} /><button className="btn ghost" onClick={() => setEdit(s)}>Modifier</button>
          <button className="btn ghost" disabled={!!busy} onBlur={() => setArmed("")} onClick={() => armed === s.id ? run("del", () => account.store.remove("stories", s.id)) : setArmed(s.id)}>{armed === s.id ? "Confirmer la suppression" : "Supprimer"}</button></div></li>)}</ul></>;
}
