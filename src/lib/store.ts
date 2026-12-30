import type { SupabaseClient } from "@supabase/supabase-js";
import type { Post, Profile, Question, Rule, Story } from "../../shared/types";

export interface Tables { stories: Story; questions: Question; posts: Post; rules: Rule }
export type TableName = keyof Tables;
export interface Data { profile: Profile | null; stories: Story[]; questions: Question[]; posts: Post[]; rules: Rule[] }
export const EMPTY: Data = { profile: null, stories: [], questions: [], posts: [], rules: [] };
const NAMES: TableName[] = ["stories", "questions", "posts", "rules"];

export interface Store {
  load(): Promise<Data>;
  saveProfile(p: Profile): Promise<void>;
  insert<T extends TableName>(table: T, row: Tables[T]): Promise<void>;
  update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>): Promise<void>;
  remove(table: TableName, id: string): Promise<void>;
}

/** Mode démo : tout reste dans ce navigateur. */
export class LocalStore implements Store {
  constructor(private storage: Pick<Storage, "getItem" | "setItem">, private key = "mon-cm:demo") {}
  private read(): Data {
    try { return { ...EMPTY, ...JSON.parse(this.storage.getItem(this.key) ?? "{}") }; } catch { return { ...EMPTY }; }
  }
  private write(d: Data) { this.storage.setItem(this.key, JSON.stringify(d)); }
  async load() { return this.read(); }
  async saveProfile(profile: Profile) { this.write({ ...this.read(), profile }); }
  async insert<T extends TableName>(table: T, row: Tables[T]) {
    const d = this.read(); this.write({ ...d, [table]: [row, ...d[table]] });
  }
  async update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
    const d = this.read(); this.write({ ...d, [table]: d[table].map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  }
  async remove(table: TableName, id: string) {
    const d = this.read(); this.write({ ...d, [table]: (d[table] as { id: string }[]).filter((r) => r.id !== id) });
  }
}

export class SupabaseStore implements Store {
  constructor(private db: SupabaseClient, private userId: string) {}
  private check(error: { message: string } | null) {
    if (error) { console.error(error.message); throw new Error("Enregistrement impossible. Vérifie ta connexion et réessaie."); }
  }
  async load(): Promise<Data> {
    const [profile, ...lists] = await Promise.all([
      this.db.from("profiles").select("*").eq("user_id", this.userId).maybeSingle(),
      ...NAMES.map((t) => this.db.from(t).select("*").order("created_at", { ascending: false }).limit(500)),
    ]);
    for (const r of [profile, ...lists]) if (r.error) { console.error(r.error.message); throw new Error("Tes données n'ont pas pu être chargées. Réessaie."); }
    return { profile: profile.data as Profile | null, ...Object.fromEntries(NAMES.map((t, i) => [t, lists[i]!.data ?? []])) } as unknown as Data;
  }
  async saveProfile(p: Profile) { this.check((await this.db.from("profiles").upsert(p)).error); }
  async insert<T extends TableName>(table: T, row: Tables[T]) { this.check((await this.db.from(table).insert(row as never)).error); }
  async update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) { this.check((await this.db.from(table).update(patch as never).eq("id", id)).error); }
  async remove(table: TableName, id: string) { this.check((await this.db.from(table).delete().eq("id", id)).error); }
}
