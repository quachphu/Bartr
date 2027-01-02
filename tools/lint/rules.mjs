// BARTR's own lint rules. Each one stops a mistake that must never come back.
// A message says what to do instead, because Claude reads it and fixes the cause.
// Add a rule here when a review finds the same mistake twice. Tests: rules.test.mjs.

const featureOf = (path) => /[\\/]src[\\/]features[\\/]([^\\/]+)[\\/]/.exec(path)?.[1];
const rule = (message, create) => ({
  meta: { type: 'problem', schema: [], messages: { found: message } },
  create,
});
const inScreens = (path) => /[\\/]src[\\/](app|components|features)[\\/]/.test(path);
const calledName = ({ callee }) =>
  callee.type === 'MemberExpression' ? callee.property.name : callee.name;
/** Reports a call in screens and components. The same call in src/lib is allowed. */
const noCallInScreens = (names) => (context) =>
  inScreens(context.filename)
    ? {
        CallExpression(node) {
          if (names.test(calledName(node))) context.report({ node, messageId: 'found' });
        },
      }
    : {};
const testCalls = new Set(['test', 'it', 'describe']);

export const rules = {
  'no-escrow': rule(
    'Never write "escrow". Stripe does not provide it. Write: "We pay the seller after you both confirm the handoff."',
    (context) => {
      const check = (node, text) => {
        if (/escrow/i.test(text)) context.report({ node, messageId: 'found' });
      };
      return {
        Literal: (node) => typeof node.value === 'string' && check(node, node.value),
        TemplateElement: (node) => check(node, node.value.raw),
        JSXText: (node) => check(node, node.value),
        Identifier: (node) => check(node, node.name),
      };
    },
  ),

  'no-table-access': rule(
    'Phones and the website never open a table. Add a versioned function in the api schema and call supabase.rpc("name_v1").',
    (context) => ({
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== 'MemberExpression') return;
        const method = callee.property.name;
        const isFileStorage =
          callee.object.type === 'MemberExpression' && callee.object.property.name === 'storage';
        const isBuiltIn =
          callee.object.type === 'Identifier' &&
          /^(Array|Buffer|Object|[A-Z]\w*Array)$/.test(callee.object.name);
        const opensTable = method === 'from' && !isFileStorage && !isBuiltIn;
        const opensSchema = method === 'schema' && node.arguments[0]?.value !== 'api';
        const hasText = typeof node.arguments[0]?.value === 'string';
        if (hasText && (opensTable || opensSchema)) context.report({ node, messageId: 'found' });
      },
    }),
  ),

  'no-raw-color': rule(
    'Do not type a color. Use a name from @bartr/design-tokens. If it is missing, add it in Figma first.',
    (context) => {
      const color = /^(#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl|oklch)a?\(.*\))$/i;
      return {
        Literal(node) {
          if (typeof node.value === 'string' && color.test(node.value.trim())) {
            context.report({ node, messageId: 'found' });
          }
        },
      };
    },
  ),

  'no-secret-in-app': rule(
    'Everyone can read what is inside an app. Keep this value in the backend (supabase secrets) and call a function.',
    (context) => {
      const secretName = /(SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|WEBHOOK|DATABASE_URL)/;
      const secretValue = /^(sk|rk)_(live|test)_|^sb_secret_|^whsec_|^sk-ant-/;
      return {
        MemberExpression(node) {
          const name = node.property.name ?? node.property.value;
          const isEnv =
            node.object.type === 'MemberExpression' && node.object.property.name === 'env';
          if (isEnv && secretName.test(String(name))) context.report({ node, messageId: 'found' });
        },
        Literal(node) {
          if (typeof node.value === 'string' && secretValue.test(node.value)) {
            context.report({ node, messageId: 'found' });
          }
        },
      };
    },
  ),

  'no-cross-feature-import': rule(
    'A feature must not import another feature. Move the shared part to src/components or src/lib.',
    (context) => {
      const here = featureOf(context.filename);
      return {
        ImportDeclaration(node) {
          if (!here) return;
          const from = String(node.source.value);
          const target =
            /^@\/features\/([^/]+)/.exec(from)?.[1] ??
            (from.startsWith('.')
              ? featureOf(new URL(from, `file://${context.filename}`).pathname + '/')
              : undefined);
          if (target && target !== here) context.report({ node, messageId: 'found' });
        },
      };
    },
  ),

  'no-skipped-test': rule(
    'Do not skip or single out a test. Fix the test or the code, so the whole set always runs.',
    (context) => ({
      CallExpression({ callee }) {
        const chained =
          callee.type === 'MemberExpression' &&
          testCalls.has(callee.object.name) &&
          ['only', 'skip', 'todo', 'fixme'].includes(callee.property.name);
        const short =
          callee.type === 'Identifier' && /^(fit|fdescribe|xit|xtest|xdescribe)$/.test(callee.name);
        if (chained || short) context.report({ node: callee, messageId: 'found' });
      },
    }),
  ),

  'no-effect': rule(
    'Effects run at surprising moments and repeat. Do the work in the button, compute the value while drawing, or load data with useQuery. If a phone event needs listening, put one hook in src/lib.',
    noCallInScreens(/^use(Layout|Insertion)?Effect$/),
  ),

  'no-timer': rule(
    'A timer hides the real cause and breaks on slow phones. Wait for the event itself: onLoad, the end of the animation, or the answer of the request.',
    noCallInScreens(/^(setTimeout|setInterval|setImmediate|requestAnimationFrame)$/),
  ),

  'no-dead-button': rule(
    'Every button must do something. Connect it to the screen that tools/design/figma-map.json names, or leave the button out.',
    (context) => {
      const empty = (node) => {
        if (node?.type === 'Identifier') return node.name === 'undefined';
        if (node?.type === 'Literal') return ['', '#', null].includes(node.value);
        if (!/Function/.test(node?.type)) return false;
        const body = node.body.type === 'BlockStatement' ? node.body.body : [node.body];
        return body.every((line) => {
          const call = line.type === 'ExpressionStatement' ? line.expression : line;
          if (call.type !== 'CallExpression') return false;
          const { callee } = call;
          return callee.name === 'alert' || callee.object?.name === 'console';
        });
      };
      return {
        JSXAttribute(node) {
          if (!/^(onPress|onClick|href)$/.test(node.name.name) || !node.value) return;
          const value =
            node.value.type === 'JSXExpressionContainer' ? node.value.expression : node.value;
          if (empty(value)) context.report({ node, messageId: 'found' });
        },
      };
    },
  ),

  'main-button-first': rule(
    'In Figma the main button is always first: primary or danger, then secondary, then quiet. Change the order.',
    (context) => {
      const places = { primary: 0, danger: 0, secondary: 1, quiet: 2 };
      /** The buttons that one child can show. Undefined: it is something else. */
      const buttons = (node) => {
        if (node.type === 'JSXExpressionContainer') return buttons(node.expression);
        if (node.type === 'LogicalExpression') return buttons(node.right);
        if (node.type === 'ConditionalExpression') {
          const both = [buttons(node.consequent), buttons(node.alternate)];
          return both.every((part) => part === undefined) ? undefined : both.flat().filter(Boolean);
        }
        if (node.type === 'JSXElement' && node.openingElement.name.name === 'Button') return [node];
      };
      const looks = (button) => {
        const look = button.openingElement.attributes.find(({ name }) => name?.name === 'look');
        const value = look?.value?.expression ?? look?.value;
        const all =
          value?.type === 'ConditionalExpression' ? [value.consequent, value.alternate] : [value];
        return all.map((one) => places[one?.value ?? 'primary'] ?? 0);
      };
      const check = ({ children }) => {
        let last = 0;
        for (const child of children) {
          if (child.type === 'JSXText' && child.value.trim() === '') continue;
          const found = buttons(child);
          if (!found) last = 0;
          const wrong = found?.find((button) => Math.max(...looks(button)) < last);
          if (wrong) context.report({ node: wrong, messageId: 'found' });
          if (found?.length) last = Math.max(last, ...found.flatMap(looks));
        }
      };
      return { JSXElement: check, JSXFragment: check };
    },
  ),

  'no-capital-inside': rule(
    'momentWords starts with a capital letter ("Tomorrow at 6:00 PM"). Inside a sentence use inSentence.',
    (context) => ({
      TemplateLiteral({ expressions, quasis }) {
        expressions.forEach((node, index) => {
          const isMoment = node.type === 'CallExpression' && calledName(node) === 'momentWords';
          const before = quasis[index].value.raw.trim();
          if (isMoment && before !== '' && !before.endsWith('.')) {
            context.report({ node, messageId: 'found' });
          }
        });
      },
    }),
  ),

  'explain-disable': rule(
    'Fix the cause. If the rule is truly wrong here, name the rule and give the reason: eslint-disable-next-line rule-name -- reason',
    (context) => ({
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const text = comment.value.trim();
          if (!/^eslint-disable/.test(text)) continue;
          const [, names, reason] =
            /^eslint-disable(?:-next-line|-line)?\s*([^\s-][^]*?)?(?:\s--\s*(.+))?$/.exec(text) ??
            [];
          if (!names || !reason) context.report({ loc: comment.loc, messageId: 'found' });
        }
      },
    }),
  ),
};
