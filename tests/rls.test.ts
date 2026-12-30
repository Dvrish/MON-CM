import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, expect, test } from "vitest";

const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b";
let db: PGlite;

/** Exécute une requête comme le ferait un utilisateur connecté à Supabase. */
const as = (who: string | null, sql: string, params: unknown[] = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.sub', $1, true)", [who ?? ""]);
    await tx.exec(`set local role ${who ? "authenticated" : "anon"}`);
    return tx.query<Record<string, any>>(sql, params);
  });
const service = (sql: string, params: unknown[] = []) =>
  db.transaction(async (tx) => { await tx.exec("set local role service_role"); return tx.query<Record<string, any>>(sql, params); });
const addStory = async (who: string, title: string) =>
  (await as(who, "insert into stories(user_id,title,story) values ($1,$2,'x') returning id", [who, title])).rows[0]!.id as string;
const addPost = async (who: string, text = "Bonjour") =>
  (await as(who, "insert into posts(user_id,title,network,text) values ($1,'t','linkedin',$2) returning id", [who, text])).rows[0]!.id as string;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
    -- Comme Supabase : droits larges par défaut, que la migration doit retirer.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    insert into auth.users values ('${A}'), ('${B}');`);
  for (const f of readdirSync("supabase/migrations").sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, "utf8"));
});

test("toutes les tables publiques ont RLS activé", async () => {
  const r = await db.query("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity");
  expect(r.rows).toEqual([]);
});

test("un utilisateur ne voit, ne modifie et ne supprime que ses lignes", async () => {
  const id = await addStory(A, "privée");
  expect((await as(B, "select * from stories")).rows).toEqual([]);
  expect((await as(B, "update stories set title='volée' where id=$1 returning id", [id])).rows).toEqual([]);
  expect((await as(B, "delete from stories where id=$1 returning id", [id])).rows).toEqual([]);
  expect((await as(A, "select title from stories where id=$1", [id])).rows).toEqual([{ title: "privée" }]);
});

test("impossible d'écrire ou de céder une ligne au nom d'un autre", async () => {
  await expect(as(B, "insert into rules(user_id,text) values ($1,'x')", [A])).rejects.toThrow(/row-level security/);
  await as(B, "insert into rules(user_id,text) values ($1,'x')", [B]);
  await expect(as(B, "update rules set user_id=$1", [A])).rejects.toThrow(/row-level security/);
});

test("un visiteur non connecté n'a accès à rien", async () => {
  for (const t of ["profiles", "stories", "questions", "posts", "rules", "subscriptions", "ai_usage"])
    await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/);
});

test("impossible de rattacher l'histoire d'un autre", async () => {
  const id = await addStory(A, "à moi");
  await expect(as(B, "insert into posts(user_id,story_id,title,network,text) values ($1,$2,'t','linkedin','x')", [B, id])).rejects.toThrow(/foreign key/);
});

test("un post doit être approuvé avant d'être publié, et son texte est alors figé", async () => {
  const id = await addPost(A);
  await expect(as(A, "update posts set status='published' where id=$1", [id])).rejects.toThrow(/post_not_approved/);
  await expect(as(A, "insert into posts(user_id,title,network,text,status) values ($1,'t','linkedin','x','approved')", [A])).rejects.toThrow(/post_must_start_new/);
  await as(A, "update posts set status='approved' where id=$1", [id]);
  await expect(as(A, "update posts set text='autre' where id=$1", [id])).rejects.toThrow(/post_text_locked/);
  await expect(as(A, "update posts set status='published', text='autre' where id=$1", [id])).rejects.toThrow(/post_text_locked/);
  await as(A, "update posts set status='published' where id=$1", [id]);
  await expect(as(A, "update posts set status='new' where id=$1", [id])).rejects.toThrow(/post_already_published/);
});

test("un texte à trous ne peut pas être approuvé", async () => {
  const id = await addPost(A, "On était [chiffre à compléter]");
  await expect(as(A, "update posts set status='approved' where id=$1", [id])).rejects.toThrow(/posts_no_hole/);
});

test("une seule question ouverte à la fois", async () => {
  const q = "insert into questions(user_id,turns) values ($1,'[]')";
  await as(A, q, [A]);
  await expect(as(A, q, [A])).rejects.toThrow(/questions_one_open/);
});

test("personne ne peut s'offrir un forfait ni remettre son compteur à zéro", async () => {
  await expect(as(A, "insert into subscriptions(user_id,plan) values ($1,'pro')", [A])).rejects.toThrow(/permission denied/);
  await expect(as(A, "update ai_usage set used=0")).rejects.toThrow(/permission denied/);
  await expect(as(A, "select consume_ai($1)", [B])).rejects.toThrow(/permission denied/);
  await expect(as(A, "select refund_ai($1)", [A])).rejects.toThrow(/permission denied/);
});

test("le quota gratuit s'arrête à 20, le remboursement et le forfait Pro le rouvrent", async () => {
  const use = async () => (await service("select consume_ai($1) ok", [A])).rows[0]!.ok;
  for (let i = 0; i < 20; i++) expect(await use()).toBe(true);
  expect(await use()).toBe(false);
  await service("select refund_ai($1)", [A]);
  expect(await use()).toBe(true);
  expect(await use()).toBe(false);
  await service("insert into subscriptions(user_id,plan) values ($1,'pro')", [A]);
  expect(await use()).toBe(true);
  expect((await as(A, "select * from my_ai_quota()")).rows).toEqual([{ used: 21, quota: 150 }]);
  await service("update subscriptions set valid_until = now() - interval '1 day' where user_id=$1", [A]);
  expect(await use()).toBe(false);
  expect((await as(B, "select * from my_ai_quota()")).rows).toEqual([{ used: 0, quota: 20 }]);
});

test("supprimer un compte efface toutes ses données", async () => {
  await db.query("delete from auth.users where id=$1", [A]);
  for (const t of ["stories", "questions", "posts", "rules", "subscriptions", "ai_usage"])
    expect((await db.query(`select 1 from ${t} where user_id=$1`, [A])).rows).toEqual([]);
});
