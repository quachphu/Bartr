---
paths:
  - 'apps/web/**'
---

# Website

- It explains the company and takes job applications. All student activity is in the phone app.
- Every page is open. Do not connect `src/lib/supabase/middleware.ts`; it closes the site to visitors.
- Server Components by default. Add `'use client'` only to the small part that needs it.
- Test a new page in `e2e/` on a computer size, a phone size and dark mode, with the axe check.
- Look at the page in a real browser before saying it is done.
