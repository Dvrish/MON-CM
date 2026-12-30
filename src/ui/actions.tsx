import { useState } from "react";
import { useNavigate } from "react-router";
import type { Question, Story } from "../../shared/types";
import { useApp } from "./app";

export function AskButton({ label = "Pose-moi une question", plain }: { label?: string; plain?: boolean }) {
  const { agent, run, busy } = useApp();
  const go = useNavigate();
  return <button className={plain ? "btn" : "btn main"} disabled={!!busy} onClick={async () => { if (await run("ask", async () => { await agent.newQuestion(); return true; })) go("/"); }}>{busy === "ask" ? "Je réfléchis…" : label}</button>;
}

export function WriteButton({ story, main }: { story: Story; main?: boolean }) {
  const { agent, data, run, busy, notify } = useApp();
  const go = useNavigate();
  const write = async () => {
    const r = await run(`draft:${story.id}`, () => agent.draft(story, data.questions.some((q) => q.status === "open")));
    if (r === "written") { notify("Tes textes sont prêts à relire."); go("/posts"); }
    if (r === "question") { notify("Il manque un détail : une question t'attend."); go("/"); }
    if (r === "blocked") notify("Il manque un détail. Réponds d'abord à la question du jour.");
  };
  return <button className={main ? "btn main" : "btn"} disabled={!!busy} onClick={write}>{busy === `draft:${story.id}` ? "J'écris…" : "En faire des posts"}</button>;
}

export function QuestionForm({ q }: { q: Question }) {
  const { agent, data, run, busy } = useApp();
  const key = `mon-cm:reponse:${q.id}:${q.turns.length}`;
  const [text, setTextState] = useState(() => { try { return sessionStorage.getItem(key) ?? ""; } catch { return ""; } });
  const setText = (v: string) => { setTextState(v); try { sessionStorage.setItem(key, v); } catch { /* sans gravité */ } };
  const send = async () => {
    const r = await run("answer", () => agent.answer(q, data.stories.find((s) => s.id === q.story_id), text.trim()));
    if (!r) return;
    try { sessionStorage.removeItem(key); } catch { /* sans gravité */ }
  };
  return <>
    {q.turns.slice(0, -1).map((t, i) => <div key={i} className="ink"><p>{t.q}</p><p>{t.a}</p></div>)}
    {q.turns.length > 1 ? <p className="margin-note ask-more">{q.turns.at(-1)!.q}</p> : <h2>{q.turns[0]!.q}</h2>}
    <label htmlFor="answer">Raconte en vrac, sans soigner. Le micro de ton clavier marche aussi.</label>
    <textarea id="answer" className="ruled" rows={7} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
    <div className="row"><button className="btn main" disabled={!text.trim() || !!busy} onClick={send}>{busy === "answer" ? "Je lis…" : "J'ai fini d'écrire"}</button>
      <button className="btn ghost" disabled={!!busy} onClick={() => run("skip", () => agent.skip(q))}>Je passe</button></div></>;
}
