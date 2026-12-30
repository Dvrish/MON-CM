import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DemoAi, ServerAi, type Ai } from "../lib/ai";
import { LocalStore, SupabaseStore, type Store } from "../lib/store";
import { AppProvider } from "./app";
import { Login } from "./Login";
import { Shell } from "./Shell";

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const configured = Boolean(URL_ && KEY);

export interface Account { id: string; email: string; demo: boolean; store: Store; ai: Ai; quota(): Promise<{ used: number; quota: number } | null>; signOut(): Promise<void>; deleteAccount(): Promise<void> }

const DEMO_FLAG = "mon-cm:demo-open", DEMO_DATA = "mon-cm:demo";
function demoAccount(leave: () => void): Account {
  const store = new LocalStore(localStorage, DEMO_DATA);
  return {
    id: "demo", email: "", demo: true, store, ai: new DemoAi(() => store.load()), quota: async () => null,
    signOut: async () => { localStorage.removeItem(DEMO_FLAG); leave(); },
    deleteAccount: async () => { localStorage.removeItem(DEMO_DATA); localStorage.removeItem(DEMO_FLAG); leave(); },
  };
}
function realAccount(db: SupabaseClient, id: string, email: string): Account {
  const token = async () => (await db.auth.getSession()).data.session?.access_token ?? "";
  return {
    id, email, demo: false, store: new SupabaseStore(db, id), ai: new ServerAi(token),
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
  const openDemo = () => { try { localStorage.setItem(DEMO_FLAG, "1"); } catch { /* navigation privée */ } setAccount(demoAccount(() => setAccount(null))); };

  useEffect(() => {
    if (localStorage.getItem(DEMO_FLAG)) openDemo();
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
