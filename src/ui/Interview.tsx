import { useState } from "react";
import type { Question } from "../../shared/types";
import { useApp } from "./app";
import { WriteButton } from "./Stories";

export function QuestionCard({ q }: { q: Question }) {
  const { agent, data, run, busy, notify } = useApp();
  const key = `mon-cm:reponse:${q.id}:${q.turns.length}`;
  const [text, setTextState] = useState(() => { try { return sessionStorage.getItem(key) ?? ""; } catch { return ""; } });
  const setText = (v: string) => { setTextState(v); try { sessionStorage.setItem(key, v); } catch { /* sans gravité */ } };
  const story = data.stories.find((s) => s.id === q.story_id);
  const send = async () => {
    const r = await run("answer", () => agent.answer(q, story, text.trim()));
    if (!r) return;
    try { sessionStorage.removeItem(key); } catch { /* sans gravité */ }
    notify(r === "saved" ? "C'est rangé dans tes histoires." : "Une précision et c'est bon.");
  };
  return <section className="ask" aria-label="Question en cours">
    {q.turns.slice(0, -1).map((t, i) => <div key={i} className="past"><p>{t.q}</p><p>{t.a}</p></div>)}
    <h2>{q.turns.at(-1)!.q}</h2>
    <label htmlFor="answer">Réponds comme à l'oral. Le micro de ton clavier marche aussi.</label>
    <textarea id="answer" rows={5} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
    <div className="row"><button className="btn main" disabled={!text.trim() || !!busy} onClick={send}>{busy === "answer" ? "Je lis…" : "Répondre"}</button>
      <button className="btn ghost" disabled={!!busy} onClick={() => run("skip", () => agent.skip(q))}>Je passe</button></div>
  </section>;
}
export function AskButton({ label = "Pose-moi une question" }: { label?: string }) {
  const { agent, run, busy } = useApp();
  return <button className="btn main" disabled={!!busy} onClick={() => run("ask", () => agent.newQuestion())}>{busy === "ask" ? "Je réfléchis…" : label}</button>;
}

export function InterviewPage() {
  const { data } = useApp();
  const open = data.questions.find((q) => q.status === "open");
  const done = data.questions.filter((q) => q.status !== "open");
  return <><h1>Interview</h1>
    {open ? <QuestionCard key={open.id + open.turns.length} q={open} /> : <section className="ask"><h2>Une question, deux minutes, une histoire de plus.</h2><AskButton /></section>}
    {done.length > 0 && <section><h2>Déjà répondu</h2><ul className="lines">{done.map((q) => { const s = data.stories.find((x) => x.id === q.story_id);
      return <li key={q.id}><div><b>{q.turns[0]!.q}</b><p>{q.status === "skipped" ? "Question passée. Elle ne reviendra pas." : q.turns.map((t) => t.a).filter(Boolean).join(" ")}</p></div>{s && <WriteButton story={s} />}</li>; })}</ul></section>}
  </>;
}
