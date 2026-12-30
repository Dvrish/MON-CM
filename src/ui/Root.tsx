import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DemoAi, ServerAi, type Ai } from "../lib/ai";
import { exampleData } from "../lib/example";
import { LocalStore, SupabaseStore, type Store } from "../lib/store";
import { AppProvider } from "./app";
import { Login } from "./Login";
import { Shell } from "./Shell";

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
/** Stockage du navigateur, ou mémoire s'il est bloqué (navigation privée, page intégrée). */
const memory = new Map<string, string>();
const fallback = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) };
const storage = (): Pick<Storage, "getItem" | "setItem" | "removeItem"> => { try { localStorage.setItem("mon-cm:test", "1"); localStorage.removeItem("mon-cm:test"); return localStorage; } catch { return fallback; } };

export const configured = Boolean(URL_ && KEY);

export interface Account { id: string; email: string; demo: false | "own" | "example"; aiLabel: string; store: Store; ai: Ai; quota(): Promise<{ used: number; quota: number } | null>; signOut(): Promise<void>; tryOwn?(): void; deleteAccount(): Promise<void> }

const DEMO_FLAG = "mon-cm:demo-open";
type DemoKind = "own" | "example";
/** Page Claude (npm run build:page) : l'IA y est fournie par le compte de la personne. */
const PAGE = import.meta.env.MODE === "page";

async function demoAccount(kind: DemoKind, open: (k: DemoKind | null) => void): Promise<Account> {
  // Deux emplacements séparés : ouvrir l'exemple n'efface jamais l'essai de la personne.
  const key = kind === "own" ? "mon-cm:demo" : "mon-cm:exemple";
  const store = new LocalStore(storage(), key);
  if (kind === "example" && !(await store.load()).profile) storage().setItem(key, JSON.stringify(exampleData()));
  const load = () => store.load();
  const live = PAGE ? await (await import("../lib/claude-page")).pageAi(load) : null;
  const leave = () => { storage().removeItem(DEMO_FLAG); if (kind === "example") storage().removeItem(key); open(null); };
  return {
    id: kind === "own" ? "demo" : "example", email: "", demo: kind, store, ai: live ?? new DemoAi(load), aiLabel: live ? "Textes écrits par Claude" : "Textes sans IA", quota: async () => null,
    signOut: async () => leave(),
    tryOwn: kind === "example" ? () => { storage().removeItem(key); open("own"); } : undefined,
    deleteAccount: async () => { storage().removeItem(key); leave(); },
  };
}
function realAccount(db: SupabaseClient, id: string, email: string): Account {
  const token = async () => (await db.auth.getSession()).data.session?.access_token ?? "";
  return {
    id, email, demo: false, aiLabel: "", store: new SupabaseStore(db, id), ai: new ServerAi(token),
    quota: async () => { const { data } = await db.rpc("my_ai_quota").maybeSingle<{ used: number; quota: number }>(); return data; },
    signOut: async () => { await db.auth.signOut(); },
    deleteAccount: async () => {
      const r = await fetch("/api/account", { method: "DELETE", headers: { authorization: `Bearer ${await token()}` } });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Le compte n'a pas été supprimé.");
      await db.auth.signOut();
    },
  };
}

export function Root() {
  const [db, setDb] = useState<SupabaseClient | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(!configured);
  const openDemo = (kind: DemoKind | null) => {
    if (!kind) return setAccount(null);
    storage().setItem(DEMO_FLAG, kind);
    void demoAccount(kind, openDemo).then(setAccount);
  };

  useEffect(() => {
    const flag = storage().getItem(DEMO_FLAG);
    if (flag) openDemo(flag === "example" ? "example" : "own");
    if (!configured) return;
    let off = () => {}, gone = false;
    void import("@supabase/supabase-js").then(({ createClient }) => {
      if (gone) return;
      const client = createClient(URL_!, KEY!);
      setDb(client);
      const { data } = client.auth.onAuthStateChange((_e, s) => {
        setReady(true);
        // Le jeton se renouvelle souvent : on garde le même compte pour ne rien recharger.
        setAccount((a) => (!s ? (a?.demo ? a : null) : a?.id === s.user.id ? a : realAccount(client, s.user.id, s.user.email ?? "")));
      });
      off = () => data.subscription.unsubscribe();
    }).catch(() => setReady(true));
    return () => { gone = true; off(); };
  }, []);

  if (account) return <AppProvider key={account.id} account={account}><Shell /></AppProvider>;
  if (!ready) return <p className="center" role="status">Chargement…</p>;
  return <Login db={db} onDemo={openDemo} />;
}
