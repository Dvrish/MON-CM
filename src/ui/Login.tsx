import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { configured } from "./Root";

const GOOGLE = import.meta.env.VITE_GOOGLE_LOGIN === "1", EMAIL = import.meta.env.VITE_EMAIL_LOGIN !== "0";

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
  const google = async () => {
    if (!db) return;
    setError("");
    const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
    if (error) { console.error(error.message); setError("La connexion avec Google n'a pas démarré. Réessaie."); }
  };
  return <main className="login">
    <div className="pitch">
      <Brand />
      <h1>Raconte ta journée. Trouve tes posts.</h1>
      <p>MON-CM est un carnet. Tu y écris ce que tu as vécu, ton CM surligne ce qui mérite un post et rédige pour chaque réseau. Rien ne part sans ton accord.</p>
      <div className="spread mini" aria-hidden="true">
        <div className="sheet"><p className="date">Mercredi 30 décembre</p><p className="ink">Livraison bloquée ce matin. J'ai rappelé <mark>quatre fournisseurs avant midi</mark>. Le chantier a pu continuer.</p><p className="margin-note">Ça, c'est un post !</p></div>
        <div className="sticky linkedin"><b>LinkedIn</b><span>Quatre appels, une matinée, et le chantier repart…</span></div>
      </div>
    </div>
    <div className="door">
      {configured && <h2>Entrer</h2>}
      {configured && GOOGLE && <button className="btn main" disabled={!db} onClick={google}>Continuer avec Google</button>}
      {state === "sent"
        ? <p role="status">Un lien de connexion est parti vers <b>{email}</b>. Ouvre-le sur cet appareil.</p>
        : configured && EMAIL && <form onSubmit={send}>
          <label htmlFor="email">Ton e-mail</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className={GOOGLE ? "btn" : "btn main"} disabled={state === "busy" || !db}>{state === "busy" ? "Envoi…" : "Recevoir mon lien de connexion"}</button>
          <p className="hint">Sans mot de passe. Un compte est créé à la première connexion.</p>
        </form>}
      {error && <p className="error" role="alert">{error}</p>}
      <h3>Découvrir sans compte</h3>
      <button className={configured ? "btn" : "btn main"} onClick={() => onDemo("example")}>Feuilleter un carnet déjà rempli</button>
      <button className="btn" onClick={() => onDemo("own")}>Ouvrir mon propre carnet</button>
      <p className="hint">Tout reste dans ce navigateur.</p>
      <Legal />
    </div>
  </main>;
}
const SITE = import.meta.env.MODE === "page" ? "https://mon-cm.vercel.app" : "";
export const Legal = () => <p className="hint"><a href={`${SITE}/confidentialite`}>Confidentialité</a> · <a href={`${SITE}/conditions`}>Conditions</a></p>;
export const Brand = () => <div className="brand"><img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="36" height="36" />MON-CM</div>;
