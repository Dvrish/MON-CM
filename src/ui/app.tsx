import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Profile } from "../../shared/types";
import { Agent } from "../lib/agent";
import { EMPTY, type Data } from "../lib/store";
import type { Account } from "./Root";

interface App {
  account: Account; agent: Agent; data: Data; busy: string | null; toast: string;
  notify(m: string): void;
  /** Lance une action nommée, bloque les doubles clics, recharge les données et affiche les erreurs. */
  run<T>(name: string, fn: () => Promise<T>): Promise<T | undefined>;
  saveProfile(p: Profile): Promise<boolean>;
}
const Ctx = createContext<App | null>(null);
export const useApp = () => useContext(Ctx)!;

export function AppProvider({ account, children }: { account: Account; children: ReactNode }) {
  const [data, setData] = useState<Data>(EMPTY);
  const [state, setState] = useState<"loading" | "ok" | string>("loading");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const lock = useRef(false), timer = useRef(0);
  const agent = useMemo(() => new Agent(account.store, account.ai, account.id), [account]);

  const load = useCallback(async () => setData(await account.store.load()), [account]);
  const first = useCallback(() => { setState("loading"); load().then(() => setState("ok"), (e: Error) => setState(e.message)); }, [load]);
  useEffect(first, [first]);

  const notify = useCallback((m: string) => { setToast(m); clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(""), 4500); }, []);
  const run = useCallback(async <T,>(name: string, fn: () => Promise<T>) => {
    if (lock.current) return undefined;
    lock.current = true; setBusy(name);
    try { return await fn(); }
    catch (e) { notify(e instanceof Error ? e.message : "Une erreur est survenue."); return undefined; }
    finally { await load().catch(() => {}); lock.current = false; setBusy(null); }
  }, [load, notify]);
  const saveProfile = useCallback(async (p: Profile) => (await run("profile", async () => { await account.store.saveProfile(p); return true; })) ?? false, [run, account]);

  if (state === "loading") return <p className="center" role="status">Chargement…</p>;
  if (state !== "ok") return <div className="center"><p>{state}</p><button className="btn main" onClick={first}>Réessayer</button></div>;
  return <Ctx.Provider value={{ account, agent, data, busy, toast, notify, run, saveProfile }}>{children}
    <div className="toast" role="status" data-on={toast ? "" : undefined}>{toast}</div></Ctx.Provider>;
}
