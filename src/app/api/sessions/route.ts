import { errorResponse } from "@/lib/game/http";
import { createSession, findSessionByCode, listRecentSessions } from "@/lib/game/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    if (code) {
      const id = await findSessionByCode(code);
      if (!id) return Response.json({ error: "No session found with that join code." }, { status: 404 });
      return Response.json({ id });
    }
    const sessions = await listRecentSessions();
    return Response.json({ sessions });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { storeName?: string; scenarioKey?: string };
    const created = await createSession(String(body.storeName ?? ""), String(body.scenarioKey ?? ""));
    return Response.json(created, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
