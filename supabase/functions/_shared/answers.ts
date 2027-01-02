/** Every refusal is one short word that the app can explain. Never technical text. */
export const refuse = (status: number, error: string) => Response.json({ error }, { status });

/** The database refuses with one short word. Any other problem stays a secret of the server. */
export const wordOf = (problem: unknown) =>
  problem instanceof Error && /^[a-z]+(_[a-z]+)+$/.test(problem.message)
    ? problem.message
    : undefined;

/** The body of a request as an object. Anything else is an empty one, so each handler checks its own fields. */
export async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return typeof body === 'object' && body ? (body as Record<string, unknown>) : {};
}
export const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
