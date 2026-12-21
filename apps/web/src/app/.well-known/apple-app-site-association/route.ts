import { appleTeamId, iosBundleId } from "@yousiverse/api";
import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json(
    {
      applinks: {
        details: appleTeamId
          ? [
              {
                appIDs: [`${appleTeamId}.${iosBundleId}`],
                components: [
                  { "/": "/movies/*" },
                  { "/": "/tv/*" },
                  { "/": "/games/*" },
                  { "/": "/books/*" },
                  { "/": "/notifications" },
                ],
              },
            ]
          : [],
      },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
