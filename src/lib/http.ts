/** Redirects after a form post. A relative address works behind any proxy. */
export function seeOther(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location } });
}

/** Reads a posted form. Returns null when the body is not a form. */
export async function readForm(request: Request): Promise<FormData | null> {
  try {
    return await request.formData();
  } catch {
    return null;
  }
}

export const notAForm = () =>
  new Response("Send this as a form (application/x-www-form-urlencoded).", {
    status: 400,
  });
