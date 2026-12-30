# How we build

## The idea

A rule in a document can be forgotten. A rule in a test cannot. When the same mistake happens twice, we
do not write another reminder. We add a lint rule, a database check or a test, so it cannot come back.

## One piece of work

| Step          | What happens                                      | Helper                                               |
| ------------- | ------------------------------------------------- | ---------------------------------------------------- |
| 1. Agree      | Say what the student can do when it is finished   | `superpowers:brainstorming`                          |
| 2. Plan       | Small steps, each with its test                   | `superpowers:writing-plans`                          |
| 3. Test first | Write a test and see it fail                      | `superpowers:test-driven-development`                |
| 4. Build      | The smallest code that passes                     | Rules in `.claude/rules` load by themselves          |
| 5. Look       | Open it like a student would                      | Playwright, Chrome DevTools, iPhone simulator        |
| 6. Check      | `npm run check`, and read the result              | `superpowers:verification-before-completion`         |
| 7. Review     | A fresh session reads the change with `REVIEW.md` | `/code-review`, and `/security-review` for high risk |
| 8. Merge      | A person merges when every check is green         | GitHub                                               |

If something breaks, use `superpowers:systematic-debugging`: find the cause before changing code.

## Which browser tool

| Question                                   | Tool                               |
| ------------------------------------------ | ---------------------------------- |
| Does it still work after every change?     | Playwright tests in `apps/web/e2e` |
| Does this page look and behave right now?  | Playwright MCP                     |
| Why is it slow, or why did a request fail? | Chrome DevTools MCP                |
| Does the phone app look right?             | iPhone simulator                   |

## The walls, from first to last

| When                  | What stops a mistake                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| Claude runs a command | Blocks force push, push to `main`, skipped checks, hosted database, live payments, printed keys |
| Claude edits a file   | Formats and lints it at once. The message says how to fix the cause                             |
| Commit                | No keys, no changed old migrations, correct format                                              |
| Push                  | `npm run check`                                                                                 |
| Pull request          | All checks again, both apps built, real database, real browser, security reading                |
| Merge                 | GitHub refuses until the required checks are green                                              |
| Installing a package  | Only versions at least 7 days old. Install scripts are off                                      |

The first four are on your own computer and can be turned off. GitHub is the wall that counts.

## BARTR's own rules

They are in `tools/lint/rules.mjs`, each with a test.

| Rule                      | Stops                                                   |
| ------------------------- | ------------------------------------------------------- |
| `no-table-access`         | An app that opens a table instead of calling a function |
| `no-secret-in-app`        | A private key inside an app                             |
| `no-escrow`               | A word that Stripe says we may not use                  |
| `no-raw-color`            | A color that is not from Figma                          |
| `no-cross-feature-import` | Features that depend on each other                      |
| `no-skipped-test`         | A test that is turned off                               |
| `explain-disable`         | Turning off a rule without a reason                     |

**Add a rule:** write the bad example in `rules.test.mjs`, see it fail, then write the rule. The message
must say what to do instead.

## Level of risk

| Level  | Examples                                                | Review                                                 |
| ------ | ------------------------------------------------------- | ------------------------------------------------------ |
| Low    | Text, look, documents                                   | Checks                                                 |
| Medium | A normal feature                                        | Checks and `/code-review`                              |
| High   | Money, sign-in, permissions, database, private data, CI | Also `/security-review`, and a person reads every line |

## Build order

1. Sign-in with a school email, the 18+ check, campus and profile.
2. Listings, photos and the AI draft.
3. Browse and search, for guests too.
4. Offers, deals, handoff with a code, and the ledger.
5. Chat, alerts, borrowing and returns, cash-out.
6. Reports and blocking, load test, restore test, security test.

## Sources

- [Solving code review at Anthropic](https://claude.dev/blog/solving-code-review-at-anthropic/)
- Claude Code: [hooks](https://code.claude.com/docs/en/hooks), [project rules](https://code.claude.com/docs/en/memory), [code review](https://code.claude.com/docs/en/code-review)
- [OWASP npm security](https://cheatsheetseries.owasp.org/cheatsheets/NPM_Security_Cheat_Sheet.html)
- [Supabase: testing your database](https://supabase.com/docs/guides/database/testing)
