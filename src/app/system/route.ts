/** The nav says "System"; the page lives at /health. A real redirect keeps both addresses working. */
export function GET() {
  return new Response(null, { status: 307, headers: { Location: "/health" } });
}
