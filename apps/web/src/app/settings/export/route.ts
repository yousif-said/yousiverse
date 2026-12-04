import { appRouter, createTRPCContext } from "@yousiverse/api";
import { after } from "next/server";

/** The signed-in person's own data as one file to keep. */
export async function GET(request: Request) {
  const ctx = await createTRPCContext({ headers: request.headers, later: after });
  if (!ctx.session) return new Response("Sign in to download your data.", { status: 401 });

  const exported = await appRouter.createCaller(ctx).profiles.export();
  const day = exported.exportedAt.toISOString().slice(0, 10);
  return new Response(JSON.stringify(exported, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="yousiverse-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
