import { useEffect, useRef, useState } from "react";
import { NETWORK_LABEL, type Network } from "../../shared/types";
import { GOALS, HOURS, JOBS, rhythm, startingProfile, suggestedNetworks, type JobId } from "../lib/adapt";
import { useNavigate } from "react-router";
import { useApp } from "./app";
import { Brand } from "./Login";

export function Onboarding() {
  const { account, saveProfile, busy } = useApp();
  const go = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [job, setJob] = useState<JobId | null>(null);
  const [goal, setGoal] = useState("");
  const [hours, setHours] = useState(0);
  const [nets, setNets] = useState<Network[] | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, [step]);

  const order = job ? suggestedNetworks(job, goal) : [];
  const chosen = nets ?? order.slice(0, Math.min(2, rhythm(hours).networks));
  const ok = [name.trim() && job, goal, hours, chosen.length][step];
  const next = async () => {
    if (step < 3) return setStep(step + 1);
    go("/", { replace: true });
    await saveProfile({ user_id: account.id, name: name.trim(), ...startingProfile({ job: job!, goal, networks: chosen, hours }) });
  };
  return <main className="onboard">
    <Brand />
    <form onSubmit={(e) => { e.preventDefault(); if (ok) void next(); }}>
      <p className="hint">Étape {step + 1} sur 4</p>
      <progress value={step + 1} max={4} aria-label="Progression" />
      {step === 0 && <><h1 ref={title} tabIndex={-1}>Ce carnet appartient à…</h1>
        <label htmlFor="name">Ton prénom</label><input id="name" maxLength={80} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />
        <Choices legend="Ta situation" name="job" value={job} onPick={(v) => { setJob(v as JobId); setNets(null); }} options={JOBS.map((j) => ({ value: j.id, label: j.label, hint: j.hint }))} /></>}
      {step === 1 && <><h1 ref={title} tabIndex={-1}>Qu'est-ce que tu veux obtenir ?</h1>
        <Choices legend="Ton objectif principal" name="goal" value={goal} onPick={(v) => { setGoal(String(v)); setNets(null); }} options={GOALS.map((g) => ({ value: g, label: g }))} /></>}
      {step === 2 && <><h1 ref={title} tabIndex={-1}>Combien de temps par semaine ?</h1>
        <Choices legend="Ton CM cale le rythme là-dessus" name="hours" value={hours} onPick={(v) => { setHours(Number(v)); setNets(null); }}
          options={HOURS.map((h) => { const r = rhythm(h.value); return { value: h.value, label: h.label, hint: `${h.hint} : ${r.postsPerWeek} post${r.postsPerWeek > 1 ? "s" : ""} et ${r.questionsPerWeek} question${r.questionsPerWeek > 1 ? "s" : ""}` }; })} /></>}
      {step === 3 && <><h1 ref={title} tabIndex={-1}>Où veux-tu être vu(e) ?</h1>
        <fieldset className="choices"><legend>Les réseaux conseillés pour toi sont cochés</legend>
          {order.map((n) => <label key={n} className="choice"><input type="checkbox" checked={chosen.includes(n)} onChange={() => setNets(chosen.includes(n) ? chosen.filter((x) => x !== n) : [...chosen, n])} /><span>{NETWORK_LABEL[n]}</span></label>)}
        </fieldset></>}
      <div className="row">
        {step > 0 && <button type="button" className="btn" onClick={() => setStep(step - 1)}>Retour</button>}
        <button className="btn main" disabled={!ok || !!busy}>{step < 3 ? "Continuer" : busy ? "Préparation…" : "Ouvrir mon carnet"}</button>
      </div>
    </form>
  </main>;
}
function Choices(p: { legend: string; name: string; value: string | number | null; onPick(v: string | number): void; options: { value: string | number; label: string; hint?: string }[] }) {
  return <fieldset className="choices"><legend>{p.legend}</legend>{p.options.map((o) =>
    <label key={o.value} className="choice"><input type="radio" name={p.name} checked={p.value === o.value} onChange={() => p.onPick(o.value)} /><span>{o.label}{o.hint && <small>{o.hint}</small>}</span></label>)}</fieldset>;
}
