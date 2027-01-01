import { test } from 'node:test';

import { RuleTester } from 'eslint';

import { rules } from './rules.mjs';

RuleTester.describe = (_name, run) => run();
RuleTester.it = test;
RuleTester.itOnly = test;

const tester = new RuleTester({
  languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
});
const errors = [{ messageId: 'found' }];
const bad = (code, filename) => ({ code, errors, ...(filename ? { filename } : {}) });
const inFeature = (code) => ({ code, filename: '/repo/apps/mobile/src/features/deals/screen.tsx' });

tester.run('no-escrow', rules['no-escrow'], {
  valid: ['const text = "We pay the seller after you both confirm.";'],
  invalid: [
    bad('const a = "Held in Escrow";'),
    bad('const a = <p>escrow</p>;'),
    bad('const escrowBalance = 1;'),
  ],
});

tester.run('no-table-access', rules['no-table-access'], {
  valid: [
    'supabase.rpc("feed_v1");',
    'supabase.storage.from("listing-photos");',
    'Array.from("abc");',
    'supabase.schema("api");',
  ],
  invalid: [bad('supabase.from("listings").select();'), bad('supabase.schema("app");')],
});

tester.run('no-raw-color', rules['no-raw-color'], {
  valid: ['const a = theme.bgPrimary;', 'const a = "#1 choice";', 'const href = "#main";'],
  invalid: [bad('const a = "#FCFAF5";'), bad('const a = "rgba(0, 0, 0, 0.5)";')],
});

tester.run('no-secret-in-app', rules['no-secret-in-app'], {
  valid: ['process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;'],
  invalid: [
    bad('process.env.STRIPE_SECRET_KEY;'),
    bad('process.env.EXPO_PUBLIC_STRIPE_SECRET_KEY;'),
    bad('const key = "sb_secret_example";'),
  ],
});

tester.run('no-cross-feature-import', rules['no-cross-feature-import'], {
  valid: [
    inFeature('import { Button } from "@/components/button";'),
    inFeature('import { DealRow } from "./deal-row";'),
    inFeature('import { DealRow } from "@/features/deals/deal-row";'),
    {
      code: 'import { Deals } from "@/features/deals";',
      filename: '/repo/apps/mobile/src/app/a.tsx',
    },
  ],
  invalid: [
    { ...inFeature('import { Chat } from "@/features/chat";'), errors },
    { ...inFeature('import { Chat } from "../chat/chat";'), errors },
  ],
});

tester.run('no-skipped-test', rules['no-skipped-test'], {
  valid: ['test("works", () => {});', 'list.skip(2);'],
  invalid: [
    bad('test.only("a", () => {});'),
    bad('describe.skip("a", () => {});'),
    bad('xit("a");'),
  ],
});

tester.run('no-effect', rules['no-effect'], {
  valid: [
    inFeature('const [open, setOpen] = useState(false);'),
    { code: 'useEffect(() => {});', filename: '/repo/apps/mobile/src/lib/app-state.ts' },
  ],
  invalid: [
    { ...inFeature('useEffect(() => { load(); }, []);'), errors },
    { ...inFeature('React.useLayoutEffect(() => {});'), errors },
    bad('useEffect(() => {});', '/repo/apps/web/src/app/early-access/form.tsx'),
  ],
});

tester.run('no-timer', rules['no-timer'], {
  valid: [
    inFeature('clearTimeout(a);'),
    { code: 'setTimeout(a, 1);', filename: '/repo/src/lib/a.ts' },
  ],
  invalid: [
    { ...inFeature('setTimeout(() => focus(), 100);'), errors },
    { ...inFeature('window.setInterval(check, 1000);'), errors },
    { ...inFeature('requestAnimationFrame(() => {});'), errors },
  ],
});

tester.run('no-dead-button', rules['no-dead-button'], {
  valid: [
    inFeature('const a = <Button onPress={() => router.push("/join")} />;'),
    inFeature('const a = <Button onPress={save} />;'),
    'const a = <a href="/early-access">a</a>;',
  ],
  invalid: [
    { ...inFeature('const a = <Button onPress={() => {}} />;'), errors },
    { ...inFeature('const a = <Button onPress={undefined} />;'), errors },
    { ...inFeature('const a = <Button onPress={() => console.log("todo")} />;'), errors },
    { ...inFeature('const a = <Button onPress={() => alert("Coming soon")} />;'), errors },
    bad('const a = <a href="#">a</a>;'),
    bad('const a = <a href="">a</a>;'),
  ],
});

tester.run('explain-disable', rules['explain-disable'], {
  valid: [
    '// eslint-disable-next-line no-undef -- the phone provides this name\nfoo;',
    '// a note',
  ],
  invalid: [
    bad('// eslint-disable-next-line\nfoo;'),
    bad('// eslint-disable-next-line no-undef\nfoo;'),
    bad('/* eslint-disable no-undef */\nfoo;'),
  ],
});
