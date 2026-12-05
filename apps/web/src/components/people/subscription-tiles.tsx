"use client";

import { useMutation } from "@tanstack/react-query";
import type { RouterOutputs } from "@yousiverse/api";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ServiceMark } from "@/components/media/service-mark";
import { Icon } from "@/components/ui/icon";
import { useTRPC } from "@/trpc/client";

type Service = NonNullable<RouterOutputs["subscriptions"]["services"]>[number];

/**
 * How many services are shown before the rest are tucked behind "More services": the ones the
 * API puts first (`POPULAR_SERVICES`), a number that fills rows of one, two, or four.
 */
const SHOWN_FIRST = 16;

type Props = {
  initialServices: Service[];
  /** True while an account is being set up: a fresh page would already be the app itself. */
  settingUp?: boolean;
};

/** The streaming subscriptions the signed-in person has, as tiles to press. Each change saves by itself. */
export function SubscriptionTiles({ initialServices, settingUp = false }: Props) {
  const trpc = useTRPC();
  const router = useRouter();
  const [services, setServices] = useState(initialServices);
  // A fresh page brings what is stored; start again from that.
  const [lastKnown, setLastKnown] = useState(initialServices);
  if (initialServices !== lastKnown) {
    setLastKnown(initialServices);
    setServices(initialServices);
  }
  const [failed, setFailed] = useState(false);
  const set = useMutation(trpc.subscriptions.set.mutationOptions());

  async function change(serviceId: string, subscribed: boolean) {
    const mark = (value: boolean) =>
      setServices((current) =>
        current.map((service) =>
          service.id === serviceId ? { ...service, subscribed: value } : service,
        ),
      );
    mark(subscribed);
    setFailed(false);
    try {
      await set.mutateAsync({ serviceId, subscribed });
      if (!settingUp) router.refresh();
    } catch {
      mark(!subscribed);
      setFailed(true);
    }
  }

  const tiles = (group: Service[]) => (
    <div className="subs">
      {group.map((service) => (
        <button
          key={service.id}
          type="button"
          className="svc"
          aria-pressed={service.subscribed}
          onClick={() => change(service.id, !service.subscribed)}
        >
          <ServiceMark name={service.name} logoUrl={service.logoUrl} />
          <span className="truncate">{service.name}</span>
          <Icon name="check" size="sm" />
        </button>
      ))}
    </div>
  );

  // A service already ticked stays in view even when it is far down the list.
  const first = services.filter((service, index) => index < SHOWN_FIRST || service.subscribed);
  const rest = services.filter((service, index) => index >= SHOWN_FIRST && !service.subscribed);

  return (
    <>
      {tiles(first)}
      {rest.length > 0 && (
        <details className="disclose">
          <summary>
            <Icon name="chev-r" size="sm" />
            More services
          </summary>
          {tiles(rest)}
        </details>
      )}
      {failed && (
        <p role="alert" className="error">
          Your subscriptions could not be updated. Check your connection and try again.
        </p>
      )}
    </>
  );
}
