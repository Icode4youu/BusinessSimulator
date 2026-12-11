import { errorResponse } from "@/lib/game/http";
import { applyAction } from "@/lib/game/service";
import type { ActionRequest } from "@/lib/game/types";

export const dynamic = "force-dynamic";

const ACTION_TYPES = new Set<ActionRequest["type"]>([
  "buy_supplies",
  "set_prices",
  "set_strategy",
  "checkout",
  "hire_staff",
  "dismiss_staff",
  "expand_aisles",
  "toggle_auto_restock",
  "close_store",
  "end_day",
  "start_day",
]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Partial<ActionRequest>;
    if (!body.type || !ACTION_TYPES.has(body.type)) {
      return Response.json({ error: "Unknown action type." }, { status: 400 });
    }
    const role = body.role === "seller" || body.role === "cashier" ? body.role : "buyer";
    const result = await applyAction(id, {
      type: body.type,
      role,
      playerName: typeof body.playerName === "string" ? body.playerName : "Player",
      cart: body.cart,
      prices: body.prices,
      strategy: body.strategy,
      aisleName: typeof body.aisleName === "string" ? body.aisleName : undefined,
      autoRestock: typeof body.autoRestock === "boolean" ? body.autoRestock : undefined,
    });
    return Response.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
