import { errorResponse } from "@/lib/game/http";
import { getSnapshot } from "@/lib/game/service";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const snapshot = await getSnapshot(id);
    if (!snapshot) return Response.json({ error: "Session not found." }, { status: 404 });
    return Response.json(snapshot);
  } catch (err) {
    return errorResponse(err);
  }
}
