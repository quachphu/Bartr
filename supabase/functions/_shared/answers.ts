/** Every refusal is one short word that the app can explain. Never technical text. */
export const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** The database refuses with one short word. Any other problem stays a secret of the server. */
export const wordOf = (problem: unknown) =>
  problem instanceof Error && /^[a-z]+(_[a-z]+)+$/.test(problem.message)
    ? problem.message
    : undefined;
