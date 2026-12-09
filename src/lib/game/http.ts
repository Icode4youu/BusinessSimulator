import { GameError } from "./engine";

export function errorResponse(err: unknown): Response {
  if (err instanceof GameError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error(err);
  return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
}
