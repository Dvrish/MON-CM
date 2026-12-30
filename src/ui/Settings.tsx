import { useEffect, useState } from "react";
import { NETWORKS, NETWORK_LABEL, type Profile } from "../../shared/types";
import { HOURS, rhythm } from "../lib/adapt";
import { useApp } from "./app";
import { Legal } from "./Login";

export function SettingsPage({ profile }: { profile: Profile }) {
  const { account, agent, data, run, busy, saveProfile, notify } = useApp();
  const [f, setF] = useState(profile);
  const [pillars, setPillars] = useState(profile.pillars.join(", "));
  const [rule, setRule] = useState("");
  const [quota, setQuota] = useState<{ used: number; quota: number } | null>(null);
  const [sure, setSure] = useState("");
  useEffect(() => { account.quota().then(setQuota, () => {}); }, [account]);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setF({ ...f, [k]: v });
  const save = async () => { if (await saveProfile({ ...f, name: f.name.trim(), pillars: pillars.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 6) })) notify("Réglages enregistrés."); };
  const download = async () => {
    if (import.meta.env.MODE === "page") { // les téléchargements sont bloqués dans une page Claude
      try { await navigator.clipboard.writeText(JSON.stringify(data, null, 2)); notify("Données copiées."); } catch { notify("Copie bloquée par le navigateur."); }
      return;
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "mon-cm-mes-donnees.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return <><h1>Réglages</h1>
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <h2>Ta marque</h2>
      <div className="two"><div><label htmlFor="f_name">Prénom</label><input id="f_name" required maxLength={80} value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div><label htmlFor="f_job">Métier ou situation</label><input id="f_job" required maxLength={120} value={f.job} onChange={(e) => set("job", e.target.value)} /></div></div>
      <label htmlFor="f_goal">Objectif</label><input id="f_goal" required maxLength={120} value={f.goal} onChange={(e) => set("goal", e.target.value)} />
      <label htmlFor="f_pil">Thèmes, séparés par des virgules (6 maximum)</label><input id="f_pil" maxLength={400} value={pillars} onChange={(e) => setPillars(e.target.value)} />
      <label htmlFor="f_voice">Ta façon de parler</label><input id="f_voice" maxLength={300} value={f.voice} onChange={(e) => set("voice", e.target.value)} />
      <h2>Tes conditions</h2>
      <label htmlFor="f_lim">Jamais en public : noms, clients, sujets</label><textarea id="f_lim" rows={4} maxLength={4000} value={f.limits} onChange={(e) => set("limits", e.target.value)} />
      <fieldset className="choices inline"><legend>Réseaux</legend>{NETWORKS.map((n) => <label key={n} className="choice"><input type="checkbox" checked={f.networks.includes(n)} onChange={() => set("networks", f.networks.includes(n) ? f.networks.filter((x) => x !== n) : [...f.networks, n])} /><span>{NETWORK_LABEL[n]}</span></label>)}</fieldset>
      <div className="two"><div><label htmlFor="f_h">Temps par semaine</label><select id="f_h" value={f.hours} onChange={(e) => { const h = Number(e.target.value); setF({ ...f, hours: h, posts_per_week: rhythm(h).postsPerWeek }); }}>{HOURS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}</select></div>
        <div><label htmlFor="f_p">Posts par semaine</label><input id="f_p" type="number" min={1} max={7} required value={f.posts_per_week} onChange={(e) => set("posts_per_week", Number(e.target.value))} /></div></div>
      {!f.networks.length && <p className="error">Choisis au moins un réseau.</p>}
      <div><button className="btn main" disabled={!!busy || !f.networks.length || !f.name.trim()}>Enregistrer</button></div>
    </form>
    <section><h2>Règles apprises</h2><p className="hint">Suivies à chaque texte. Tes refus et corrections peuvent en ajouter.</p>
      <ul className="lines">{data.rules.map((r) => <li key={r.id} className="side-by"><div>{r.text}</div><button className="btn ghost" disabled={!!busy} onClick={() => run("rule", () => account.store.remove("rules", r.id))}>Retirer</button></li>)}</ul>
      <form className="add" onSubmit={async (e) => { e.preventDefault(); if (rule.trim() && await run("rule", async () => { await agent.addRule(rule.trim()); return true; })) setRule(""); }}>
        <input aria-label="Nouvelle règle" maxLength={500} placeholder="ex. Toujours citer mon équipe" value={rule} onChange={(e) => setRule(e.target.value)} /><button className="btn" disabled={!rule.trim() || !!busy}>Ajouter</button></form></section>
    <section className="stack"><h2>Compte</h2>
      {account.email && <p>{account.email}</p>}
      {quota && <p>{quota.used} appels à l'agent sur {quota.quota} ce mois-ci.</p>}
      <div className="row"><button className="btn" onClick={download}>{import.meta.env.MODE === "page" ? "Copier" : "Télécharger"} mes données</button><button className="btn" onClick={() => void account.signOut()}>{account.demo ? "Quitter la démo" : "Se déconnecter"}</button></div>
      <Legal />
      <details><summary>Supprimer {account.demo ? "les données de la démo" : "mon compte"}</summary><div className="stack">
        <p>Tes pages, tes posts et tes règles seront effacés définitivement.</p>
        <label htmlFor="sure">Écris SUPPRIMER pour confirmer</label><input id="sure" autoComplete="off" value={sure} onChange={(e) => setSure(e.target.value)} />
        <div><button className="btn danger" disabled={sure !== "SUPPRIMER" || !!busy} onClick={() => run("delete", () => account.deleteAccount())}>Supprimer définitivement</button></div></div></details></section></>;
}
