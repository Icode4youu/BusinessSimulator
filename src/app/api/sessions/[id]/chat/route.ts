import { errorResponse } from "@/lib/game/http";
import { listChat, postChat } from "@/lib/game/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const after = Number(new URL(request.url).searchParams.get("after") ?? 0);
    const messages = await listChat(id, Number.isFinite(after) ? after : 0);
    return Response.json({ messages });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { role?: string; author?: string; message?: string };
    const message = await postChat(id, String(body.role ?? "buyer"), String(body.author ?? "Player"), String(body.message ?? ""));
    return Response.json({ message }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
