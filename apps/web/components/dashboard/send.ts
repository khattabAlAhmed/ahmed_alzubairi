export type SendResult<Body = unknown> =
  | { ok: true; body: Body }
  /** `message` is the server's localized text, when it sent one. */
  | { ok: false; message: string | null };

/** One JSON call to an admin route. The route checks the permission. */
export async function sendJson<Body = unknown>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body: unknown,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult<Body>> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, message: null };
  }
  const reply = (await response.json().catch(() => null)) as unknown;
  if (response.ok) return { ok: true, body: reply as Body };
  const message = (reply as { error?: { message?: unknown } } | null)?.error?.message;
  return { ok: false, message: typeof message === "string" ? message : null };
}
