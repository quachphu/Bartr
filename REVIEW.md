# What a reviewer looks for

Lint, types and tests already check style. Do not repeat them. Look for what a computer cannot see.

## Always important

- **Money:** can it be charged, paid or returned twice, or in a wrong amount? Are the steps still right if it stops half way?
- **Permission:** can one student read or change what belongs to another by sending a different id?
- **Same moment:** what happens when two people accept, cancel or confirm together?
- **Private data:** does an email, message, place, photo or key reach a log, an error, a URL or an AI company?
- **Untrusted text:** can a listing or a photo give instructions to our AI? The AI may only fill in a draft.
- **Promise:** does the text on a screen promise something the backend or the policies do not do?

## Important for screens

- An empty, loading, error or offline state is missing.
- A screen reader cannot use it, or the largest text size breaks it.

## Do not report

- Formatting, naming taste, or anything in `.claude/skills` and `package-lock.json`.
- A problem without a clear example of how it goes wrong.

## Limits

- At most 5 small remarks. Say how many you left out.
- Stop after 3 rounds. If it still has serious problems, a person decides.
- The same mistake twice means a new rule in `tools/lint` or a new test, not another comment.
