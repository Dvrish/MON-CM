import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { configured } from "./Root";

export function Login({ db, onDemo }: { db: SupabaseClient | null; onDemo(kind: "own" | "example"): void }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const send = async (e: FormEvent) => {
    e.preventDefault(); if (!db) return;
    setState("busy"); setError("");
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
    if (error) { console.error(error.message); setState("idle"); setError("Le lien n'a pas pu être envoyé. Vérifie l'adresse et réessaie dans une minute."); } else setState("sent");
  };
  return <main className="login">
    <div className="pitch">
      <Brand />
      <h1>Tu racontes. Ton CM écrit.</h1>
      <p>MON-CM te pose une question sur ce que tu as vécu, puis en tire des posts pour chaque réseau. Rien ne part sans ton accord.</p>
      <div className="talk" aria-hidden="true">
        <p>Qu'est-ce que tu as réglé cette semaine que personne n'a vu ?</p>
        <p>Une livraison bloquée. J'ai rappelé quatre fournisseurs avant midi.</p>
        <p><b>LinkedIn</b> Quatre appels, une matinée, et le chantier a pu continuer…</p>
      </div>
    </div>
    <div className="door">
      {configured && <h2>Entrer</h2>}
      {state === "sent"
        ? <p role="status">Un lien de connexion est parti vers <b>{email}</b>. Ouvre-le sur cet appareil.</p>
        : configured && <form onSubmit={send}>
          <label htmlFor="email">Ton e-mail</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn main" disabled={state === "busy" || !db}>{state === "busy" ? "Envoi…" : "Recevoir mon lien de connexion"}</button>
          <p className="hint">Sans mot de passe. Un compte est créé à la première connexion.</p>
          {error && <p className="error" role="alert">{error}</p>}
        </form>}
      <h3>Découvrir sans compte</h3>
      <button className={configured ? "btn" : "btn main"} onClick={() => onDemo("example")}>Visiter un espace déjà rempli</button>
      <button className="btn" onClick={() => onDemo("own")}>Essayer avec mes histoires</button>
      <p className="hint">Tout reste dans ce navigateur.</p>
    </div>
  </main>;
}
export const Brand = () => <div className="brand"><img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="36" height="36" />MON-CM</div>;
