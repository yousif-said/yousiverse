"use client";

import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Thumb } from "@/components/media/artwork";
import { Medium } from "@/components/media/medium";
import { confirmAction } from "@/components/ui/confirm";
import { Icon } from "@/components/ui/icon";
import { toast } from "@/components/ui/toast";
import { pluralize } from "@/lib/format";
import type { LinkSuggestion } from "@/lib/links";
import { mediaPath } from "@/lib/media";
import { useTRPC } from "@/trpc/client";
import {
  approvingDoes,
  QUEUE_RELATIONS,
  queueOrder,
  relationToTitle,
  type Side,
  sideLabel,
  youniverseOf,
} from "./sides";

type Decision = "approve" | "reject";

function SideTitle({ side, sub }: { side: Side; sub?: string }) {
  return (
    <>
      <Thumb title={{ ...side, posterUrl: side.posterUrl ?? null }} decorative />
      <div className="min-w-0">
        <Link className="row__title block" href={mediaPath(side.type, side.providerId)}>
          {side.title}
        </Link>
        <div className="row__sub">
          <Medium type={side.type} />
          {side.releaseYear ? <span>{side.releaseYear}</span> : null}
          {sub && <span>{sub}</span>}
        </div>
      </div>
    </>
  );
}

function summaryOf(suggestion: LinkSuggestion): string {
  const [first, second] = queueOrder(suggestion);
  return `${sideLabel(first)} ${QUEUE_RELATIONS[suggestion.kind]} ${sideLabel(second)}`;
}

export function SuggestionGroup({ suggestions }: { suggestions: LinkSuggestion[] }) {
  const trpc = useTRPC();
  const router = useRouter();
  const approve = useMutation(trpc.links.approve.mutationOptions());
  const reject = useMutation(trpc.links.reject.mutationOptions());
  const [settled, setSettled] = useState<string[]>([]);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState<{ done: number; of: number }>();
  const busy = progress !== undefined;

  const waiting = suggestions.filter(({ id }) => !settled.includes(id));
  const [first] = waiting;
  if (!first) return null;

  async function settle(id: string, decision: Decision): Promise<boolean> {
    try {
      await (decision === "approve" ? approve : reject).mutateAsync({ id });
    } catch (error) {
      const { data } = error as { data?: { code?: string } };
      setProblems((current) => ({
        ...current,
        [id]:
          data?.code === "NOT_FOUND"
            ? "One of these titles is no longer at its source. Reject the suggestion."
            : `Couldn't ${decision} this link. Try again.`,
      }));
      return false;
    }
    setSettled((current) => [...current, id]);
    return true;
  }

  async function settleOne(id: string, decision: Decision) {
    setProgress({ done: 0, of: 1 });
    if (await settle(id, decision)) {
      toast(decision === "approve" ? "Link approved" : "Suggestion rejected");
      router.refresh();
    }
    setProgress(undefined);
  }

  async function settleAll(decision: Decision, title: string) {
    const all = waiting.map(({ id }) => id);
    const sure = await confirmAction(
      decision === "approve"
        ? {
            title: `Approve all ${all.length}?`,
            body: `Each one is linked to ${title}. Wikidata can be wrong, so look through them first.`,
            confirm: "Approve all",
          }
        : {
            title: `Reject all ${all.length}?`,
            body: "They won't be suggested again.",
            confirm: "Reject all",
          },
    );
    if (!sure) return;
    let done = 0;
    for (const [at, id] of all.entries()) {
      setProgress({ done: at, of: all.length });
      if (await settle(id, decision)) done += 1;
    }
    setProgress(undefined);
    toast(
      `${pluralize(done, "suggestion")} ${decision === "approve" ? "approved" : "rejected"}`,
      done < all.length ? { failed: true } : undefined,
    );
    router.refresh();
  }

  const { title } = first;
  return (
    <section className="panel linking" aria-label={`Suggestions for ${sideLabel(title)}`}>
      <header className="linking__head">
        <SideTitle side={title} />
        <p className="linking__of">
          <Icon name="orbit" size="sm" />
          {youniverseOf(first)}
        </p>
        {waiting.length > 1 && (
          <div className="linking__all">
            {busy && progress.of > 1 && (
              <span className="hint mono" role="status">
                {progress.done} of {progress.of}
              </span>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              disabled={busy}
              onClick={() => settleAll("reject", title.title)}
            >
              Reject all
            </button>
            <button
              type="button"
              className="btn btn--soft btn--sm"
              disabled={busy}
              onClick={() => settleAll("approve", title.title)}
            >
              Approve all {waiting.length}
            </button>
          </div>
        )}
      </header>
      <ul>
        {waiting.map((suggestion) => {
          const { id, target, joins, adds } = suggestion;
          return (
            <li key={id} className="linking__row">
              <SideTitle side={target} sub={relationToTitle(suggestion)} />
              <div className="linking__act">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={busy}
                  aria-label={`Reject: ${summaryOf(suggestion)}`}
                  onClick={() => settleOne(id, "reject")}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="btn btn--soft btn--sm"
                  disabled={busy}
                  aria-label={`Approve: ${summaryOf(suggestion)}`}
                  onClick={() => settleOne(id, "approve")}
                >
                  <Icon name="check" size="sm" />
                  Approve
                </button>
              </div>
              {joins.length > 0 && !adds && (
                <p className="linking__note hint">{approvingDoes(suggestion)}</p>
              )}
              {problems[id] && (
                <p role="alert" className="linking__note error">
                  {problems[id]}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
