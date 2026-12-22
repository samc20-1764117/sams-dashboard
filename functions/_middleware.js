// Pages serves the whole repo root as static files. Keep non-app files (backups, internal docs,
// migrations, tooling config) from being publicly fetchable. Added 2026-12-21 security review.
const BLOCKED = /^\/(backup[^/]*|restore\.js|CLAUDE\.md|README\.md|rules(\/.*)?|migrations(\/.*)?|alexa-skill(\/.*)?|\.claude(\/.*)?|\.git(\/.*)?|\.github(\/.*)?)$/i;
export async function onRequest(context) {
  const p = new URL(context.request.url).pathname;
  if (BLOCKED.test(p)) return new Response('Not found', { status: 404 });
  return context.next();
}
