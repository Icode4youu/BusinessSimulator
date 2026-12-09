import { errorResponse } from "@/lib/game/http";
import { getLeaderboard } from "@/lib/game/service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const leaderboard = await getLeaderboard();
    return Response.json({ leaderboard });
  } catch (err) {
    return errorResponse(err);
  }
}
