# Database rules

## Two rooms

| Schema | What is inside                | Who can enter                  |
| ------ | ----------------------------- | ------------------------------ |
| `app`  | Every table                   | Only our backend               |
| `api`  | Functions such as `health_v1` | The phone, one grant at a time |

The phone never sees a table. It asks a function, and the function checks who is asking. If we change a
table later, old phones keep working, because `feed_v1` stays the same and new phones use `feed_v2`.

**Row Level Security (RLS)** is a rule in the database that decides which rows a person may read. It is
our second wall: if a function has a mistake, the table still refuses.

## The database checks itself

`app.security_problems()` lists every object that breaks a rule. It must return nothing. It finds:

- a table without RLS, or open to phones
- a table or view in `api`, or anything in `public`
- a `security definer` function without `set search_path = ''`
- a function that everyone can run, or any function in `public` that a phone can run
- a money column that is not whole cents

## Two ways to test

| Command                                         | Runs on                             | When                         |
| ----------------------------------------------- | ----------------------------------- | ---------------------------- |
| `npm run test:db`                               | A small Postgres inside Node        | Always, takes seconds        |
| `npm run test:speed`                            | The search with 100,000 items       | After a change of the search |
| `npx supabase db start && npx supabase test db` | The real Supabase database (Docker) | On GitHub, or at home        |

Both use the same files in `supabase/tests/database`.

An error that the app explains is one short word, such as `username_taken`: `raise exception 'username_taken'`.

## Change the database

1. Write a test and see it fail.
2. `npx supabase migration new add_listings`
3. Write the change. Run `npm run test:db`.
4. Open a pull request. After the merge, a person sends it to the hosted project.

If a change would remove data, first stop using it in one release, then remove it in a later release.
The file needs the line `-- approved-data-loss: <reason>`.
