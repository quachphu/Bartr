// npm run test:speed: the search with 100,000 items on one campus. Every answer must take less than a second.
// A small Postgres inside Node is slower than a real one, so this is the careful side.
import { openDatabase } from './local-database.mjs';

const mostMs = 1000;
const db = await openDatabase();
console.log('Filling the database with 100,000 items. This takes about a minute.');
await db.exec(`
  update app.campuses set is_open = true;
  insert into auth.users select gen_random_uuid(), n || '@student.csulb.edu', now() from generate_series(1, 5000) n;
  insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at)
  select id, (select id from app.campuses limit 1), 'A', 'B', 'A', 'user' || row_number() over (), now() from auth.users;
  create temporary table numbered as select id, row_number() over () as k from app.students;
  insert into app.items (owner_id, campus_id, request_key, title, type, size, color, material, condition,
    description, swap_kinds, swap_sizes, swap_wish, published_at)
  select owner.id, (select id from app.campuses limit 1), gen_random_uuid(),
    (array['Navy', 'Camel', 'Green', 'Soft', 'Vintage'])[1 + n % 5] || ' '
      || (array['blazer', 'coat', 'shirt', 'dress', 'sneakers', 'tote', 'jeans'])[1 + n % 7] || ' ' || n,
    (array['Coat', 'Knit', 'Shirt', 'Trousers', 'Dress', 'Shoes', 'Bag', 'Other'])[1 + n % 8],
    (array['XS', 'S', 'M', 'L', 'XL', '30', '9'])[1 + n % 7], (array['Black', 'Blue', 'Green', 'Brown'])[1 + n % 4],
    (array['Wool', 'Cotton', 'Linen'])[1 + n % 3], (array['Like new', 'Good', 'Worn'])[1 + n % 3],
    'A nice piece that I wore a few times.', '{Anything}', '{M}', '', now() - n * interval '1 minute'
  from generate_series(1, 100000) as series (n) join numbered owner on owner.k = 1 + n % 5000;
  insert into app.preferences (student_id, sizes) select id, '{"tops": ["M"], "waist": ["30"]}' from numbered where k = 1;
  analyze;`);
const { rows } = await db.query('select id from numbered where k = 1');

const searches = [
  {},
  { words: 'wool coat' },
  { words: 'velvet' },
  { words: 'w' },
  { sizes: ['M'], conditions: ['Worn'], types: ['Dress'] },
  { my_sizes: true },
  { sort: 'my_sizes' },
  { words: 'coat', sort: 'my_sizes' },
];
let slow = 0;
for (const student of ['', rows[0].id]) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [student]);
  for (const filters of searches) {
    const times = [];
    for (let turn = 0; turn < 5; turn += 1) {
      const start = performance.now();
      await db.query('select api.feed_v2($1)', [filters]);
      times.push(performance.now() - start);
    }
    const longest = Math.round(Math.max(...times));
    if (longest > mostMs) slow += 1;
    console.log(
      `${longest > mostMs ? 'SLOW' : 'ok  '} ${String(longest).padStart(5)} ms  ${student ? 'student' : 'guest  '} ${JSON.stringify(filters)}`,
    );
  }
}
await db.close();
process.exit(slow > 0 ? 1 : 0);
