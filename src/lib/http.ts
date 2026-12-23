/** Redirects after a form post. A relative address works behind any proxy. */
export function seeOther(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location } });
}
