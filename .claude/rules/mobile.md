---
paths:
  - 'apps/mobile/**'
---

# Phone app

- Build a screen only from its Figma frame. Name the frame in the pull request.
- Colors, space, corners and text styles come from `@bartr/design-tokens`.
- Reach the backend only with `supabase.rpc('name_v1', …)`. Never open a table.
- The phone never decides a price, a permission or the next step of a deal. It shows what the backend says.
- Every screen handles: empty, loading, error, offline, dark, largest text.
- Every control has a role and a label. Touch targets are at least 48.
- Back goes one step. A guest can look around without an account.
- Test what a student sees and does, with `getByRole` and `getByLabelText`. No snapshots.
- Never save a session, name or message in plain storage. Use `src/lib/secure-session-storage.ts`.
