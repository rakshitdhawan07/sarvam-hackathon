import { openReservedCall } from "@/lib/limits";
import { currentReader } from "@/lib/reader";
import { failure } from "@/lib/respond";

/**
 * The voice SDK asks this route for a one-time call address, so the API key
 * stays on the server. The requested path is ignored on purpose: only our own
 * agent can ever be called with our key, once for each line booked in /api/calls.
 */
export async function GET() {
  const { SARVAM_VOICE_API_KEY, SARVAM_ORG_ID, SARVAM_WORKSPACE_ID, SARVAM_APP_ID } = process.env;
  if (!SARVAM_VOICE_API_KEY || !SARVAM_ORG_ID || !SARVAM_WORKSPACE_ID || !SARVAM_APP_ID) {
    return Response.json({ error: "Voice agent settings are missing in .env.local." }, { status: 500 });
  }

  try {
    const reader = await currentReader();
    if (!reader || !(await openReservedCall(reader))) {
      return Response.json({ error: "Book a line first." }, { status: 403 });
    }
    const url = `https://apps.sarvam.ai/api/app-runtime/orgs/${SARVAM_ORG_ID}/workspaces/${SARVAM_WORKSPACE_ID}/apps/${SARVAM_APP_ID}/url?interaction_type=call`;
    // The line is already booked, so one dropped connection shouldn't cost the reader their call.
    const ask = () =>
      fetch(url, { headers: { "X-API-Key": SARVAM_VOICE_API_KEY }, cache: "no-store", signal: AbortSignal.timeout(6000) });
    const upstream = await ask().catch(ask);
    const headers = new Headers({
      "content-type": upstream.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store",
    });
    const retry = upstream.headers.get("x-retry-after");
    if (retry) headers.set("x-retry-after", retry);
    return new Response(await upstream.text(), { status: upstream.status, headers });
  } catch (error) {
    return failure(error);
  }
}
