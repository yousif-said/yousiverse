import { appRouter, createTRPCContext } from "@yousiverse/api";
import { after } from "next/server";

type Exported = Awaited<
  ReturnType<ReturnType<typeof appRouter.createCaller>["profiles"]["export"]>
>;

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function toCsv(exported: Exported): string {
  const header = [
    "Title",
    "Type",
    "Year",
    "Status",
    "Rating",
    "Visibility",
    "Provider",
    "Provider ID",
    "Added",
    "Finished",
    "Review",
  ];
  const reviewsByKey = new Map<string, string>();
  for (const review of exported.reviews) {
    if (review.season !== null || review.episode !== null) continue;
    reviewsByKey.set(`${review.provider}:${review.providerId}`, review.body);
  }
  const rows = exported.library.map((entry) => [
    entry.title,
    entry.type,
    entry.year,
    entry.status,
    entry.rating,
    entry.visibility,
    entry.provider,
    entry.providerId,
    entry.addedAt,
    entry.finishedAt,
    reviewsByKey.get(`${entry.provider}:${entry.providerId}`) ?? "",
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function toMarkdown(exported: Exported): string {
  const lines: string[] = [];
  const day = exported.exportedAt.toISOString().slice(0, 10);
  const handle = exported.profile?.username ? `@${exported.profile.username}` : "Yousiverse user";
  lines.push(`# Yousiverse Export — ${handle}`, "", `Exported ${day}.`, "");

  lines.push("## Library", "");
  if (exported.library.length === 0) {
    lines.push("No titles yet.", "");
  } else {
    for (const entry of exported.library) {
      const year = entry.year ? ` (${entry.year})` : "";
      const rating = entry.rating !== null ? ` — ${entry.rating}/10` : "";
      lines.push(`- **${entry.title}**${year} [${entry.type}, ${entry.status}]${rating}`);
    }
    lines.push("");
  }

  lines.push("## Reviews", "");
  if (exported.reviews.length === 0) {
    lines.push("No reviews yet.", "");
  } else {
    for (const review of exported.reviews) {
      const where =
        review.season !== null && review.episode !== null
          ? ` S${review.season}E${review.episode}`
          : "";
      lines.push(`### ${review.title}${where}`, "", review.body, "");
    }
  }

  lines.push("## Lists", "");
  if (exported.lists.length === 0) {
    lines.push("No lists yet.", "");
  } else {
    for (const list of exported.lists) {
      lines.push(`### ${list.name}`, "");
      if (list.description) lines.push(list.description, "");
      for (const item of list.titles as { title?: string; type?: string; year?: number | null }[]) {
        const year = item.year ? ` (${item.year})` : "";
        lines.push(`- ${item.title ?? "Untitled"}${year}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}

export async function GET(request: Request) {
  const ctx = await createTRPCContext({ headers: request.headers, later: after });
  if (!ctx.session) return new Response("Sign in to download your data.", { status: 401 });

  const format = new URL(request.url).searchParams.get("format") ?? "json";
  const exported = await appRouter.createCaller(ctx).profiles.export();
  const day = exported.exportedAt.toISOString().slice(0, 10);

  if (format === "csv") {
    return new Response(toCsv(exported), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="yousiverse-${day}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }
  if (format === "md") {
    return new Response(toMarkdown(exported), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="yousiverse-${day}.md"`,
        "Cache-Control": "no-store",
      },
    });
  }
  return new Response(JSON.stringify(exported, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="yousiverse-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
