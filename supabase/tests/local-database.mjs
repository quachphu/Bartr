// A small Postgres inside Node, with the parts of Supabase that our migrations need.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import { btree_gin } from '@electric-sql/pglite/contrib/btree_gin';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pgtap } from '@electric-sql/pglite-pgtap';
import { plpgsql_check } from '@electric-sql/pglite-plpgsql-check';

const migrationsFolder = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

// Supabase makes these before our first migration runs.
const supabaseStart = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create role supabase_auth_admin nologin;
  create schema extensions;
  grant usage on schema extensions to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create function public.rls_auto_enable() returns event_trigger language plpgsql security definer
    set search_path = pg_catalog, pg_temp as $$ begin null; end; $$;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  grant usage on schema auth to anon, authenticated, service_role;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
`;

/** A new, empty database with every migration. */
export async function openDatabase() {
  const db = await PGlite.create({ extensions: { btree_gin, btree_gist, pgtap, plpgsql_check } });
  await db.exec(supabaseStart);
  for (const name of readdirSync(migrationsFolder).sort()) {
    if (name.endsWith('.sql')) await db.exec(readFileSync(join(migrationsFolder, name), 'utf8'));
  }
  return db;
}
