// The two parts of the backend's own runtime that we use. It lets the normal type check read our code.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Response | Promise<Response>): unknown;
};
