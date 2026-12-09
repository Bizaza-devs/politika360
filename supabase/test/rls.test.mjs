// Row Level Security tests for the accounts migration. Runs the real migration file against PGlite (Postgres in
// WebAssembly) with a minimal stand-in for Supabase's auth schema: auth.users, auth.uid() reading the JWT subject,
// and the anon / authenticated roles. Each check switches role and JWT subject the way PostgREST does.
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
let db;

const AUTH_STUB = `
create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
`;

/** Runs `sql` as the given user (or anon) inside a transaction that is always rolled back. */
async function as(user, sql, params = []) {
  await db.exec("begin");
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? ""]);
    await db.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return await db.query(sql, params);
  } finally {
    await db.exec("rollback");
  }
}

before(async () => {
  db = new PGlite();
  await db.exec(AUTH_STUB);
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  // Sign-up: Supabase inserts into auth.users; the trigger creates the profile.
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'anna@users.politika360.invalid', '{"username":"anna"}'), ($2, 'bela@users.politika360.invalid', '{"username":"Bela","recovery_email":"bela@example.com"}')`, [A, B]);
  await db.query(`insert into public.saved_items (user_id, kind, item_id, label) values ($1, 'term', 'kata', 'kata'), ($2, 'story', 's-1', 'Egy hír')`, [A, B]);
  await db.query(`insert into public.preferences (user_id, outlets) values ($1, '{telex}'), ($2, '{index}')`, [A, B]);
});

test("the sign-up trigger creates a lower-cased profile with the optional recovery address", async () => {
  const { rows } = await db.query(`select id, username, recovery_email from public.profiles order by username`);
  assert.deepEqual(rows, [
    { id: A, username: "anna", recovery_email: null },
    { id: B, username: "bela", recovery_email: "bela@example.com" },
  ]);
});

test("an invalid username stops the sign-up", async () => {
  await assert.rejects(db.query(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'x@users.politika360.invalid', '{"username":"no spaces!"}')`), /check constraint/);
});

test("each user reads only their own profile, saved items and preferences", async () => {
  assert.deepEqual((await as(A, `select username from public.profiles`)).rows, [{ username: "anna" }]);
  assert.deepEqual((await as(A, `select item_id from public.saved_items`)).rows, [{ item_id: "kata" }]);
  assert.deepEqual((await as(B, `select outlets from public.preferences`)).rows, [{ outlets: ["index"] }]);
});

test("anon sees nothing and can write nothing", async () => {
  await assert.rejects(as(null, `select * from public.saved_items`), /permission denied/);
  await assert.rejects(as(null, `select * from public.profiles`), /permission denied/);
  await assert.rejects(as(null, `insert into public.preferences (user_id) values ('${A}')`), /permission denied/);
});

test("a user cannot write rows for someone else", async () => {
  await assert.rejects(as(A, `insert into public.saved_items (user_id, kind, item_id, label) values ('${B}', 'term', 'x', 'x')`), /row-level security/);
  // Updates and deletes of another user's rows match nothing.
  assert.equal((await as(A, `update public.preferences set outlets = '{hvg}' where user_id = '${B}'`)).affectedRows, 0);
  assert.equal((await as(A, `delete from public.saved_items where user_id = '${B}'`)).affectedRows, 0);
  await assert.rejects(as(A, `update public.preferences set user_id = '${B}' where user_id = '${A}'`), /row-level security/);
});

test("a user writes their own rows; user_id defaults to the signed-in user", async () => {
  const r = await as(A, `insert into public.saved_items (kind, item_id, label) values ('story', 's-9', 'Hír') returning user_id`);
  assert.deepEqual(r.rows, [{ user_id: A }]);
  const u = await as(A, `update public.preferences set categories = '{EU}', topics = '{költségvetés}' where user_id = '${A}' returning categories`);
  assert.deepEqual(u.rows, [{ categories: ["EU"] }]);
  await assert.rejects(as(A, `update public.preferences set categories = '{Sport}'`), /check constraint/);
});

test("the username is fixed; only the recovery address can change, and only one's own", async () => {
  await assert.rejects(as(A, `update public.profiles set username = 'hacker'`), /permission denied/);
  assert.equal((await as(A, `update public.profiles set recovery_email = 'anna@example.com' where id = '${A}'`)).affectedRows, 1);
  assert.equal((await as(A, `update public.profiles set recovery_email = 'x@example.com' where id = '${B}'`)).affectedRows, 0);
  await assert.rejects(as(A, `insert into public.profiles (id, username) values (gen_random_uuid(), 'fake')`), /permission denied/);
});
