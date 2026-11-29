export function redirectTarget(state: unknown): string {
  if (state === null || typeof state !== "object" || !("from" in state)) return "/";

  const { from } = state;
  if (from === null || typeof from !== "object" || !("pathname" in from)) return "/";

  const { pathname } = from;
  return typeof pathname === "string" && /^\/(?![\\/])/.test(pathname) ? pathname : "/";
}
