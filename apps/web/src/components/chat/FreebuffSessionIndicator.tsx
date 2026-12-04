import { secondTick, toServerClock } from "@t3tools/client-runtime/clock";
import type { EnvironmentId, ServerProviderFreebuffSession } from "@t3tools/contracts";
import { formatDuration } from "@t3tools/shared/orchestrationTimingCopy";
import { useSyncExternalStore } from "react";
import { useGT, useMessages } from "gt-react";
import { cn } from "~/lib/utils";
import { SharedTooltipTrigger } from "~/components/ui/shared-tooltip";

import { resolveFreebuffSessionDisplay } from "./FreebuffSessionIndicator.logic";

const subscribeNever = () => () => {};

export function FreebuffSessionIndicator(props: {
  environmentId: EnvironmentId;
  session: ServerProviderFreebuffSession | undefined;
  compact: boolean;
}) {
  const gt = useGT();
  const messages = useMessages();
  const nowMs = useSyncExternalStore(
    props.session?.state === "active" ? secondTick.subscribe : subscribeNever,
    secondTick.getSnapshot,
    secondTick.getSnapshot,
  );
  const display = resolveFreebuffSessionDisplay(
    props.session,
    toServerClock(props.environmentId, nowMs),
  );
  const state = display.state;
  const text =
    state === "active"
      ? gt("Freebuff session: {duration} remaining", {
          duration: formatDuration(display.remainingMs, messages),
        })
      : state === "expired"
        ? gt("Freebuff session expired")
        : state === "stopped"
          ? gt("Freebuff session stopped")
          : gt("Freebuff session unavailable");
  return (
    <SessionLabel
      state={state}
      text={text}
      announcementText={state === "active" ? gt("Freebuff session active") : text}
      compact={props.compact}
    />
  );
}

function SessionLabel(props: {
  state: "active" | "expired" | "stopped" | "unavailable";
  text: string;
  announcementText: string;
  compact: boolean;
}) {
  return (
    <SharedTooltipTrigger
      label={props.text}
      render={
        <span
          className={cn(
            "flex h-7 shrink-0 items-center rounded-md border border-border/60 px-2 text-xs tabular-nums text-muted-foreground",
            props.compact ? "max-w-32 truncate" : "whitespace-nowrap",
          )}
          data-freebuff-session-state={props.state}
        >
          <span
            aria-hidden={props.state !== "active"}
            role={props.state === "active" ? "timer" : undefined}
            aria-live={props.state === "active" ? "off" : undefined}
          >
            {props.text}
          </span>
          <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {props.announcementText}
          </span>
        </span>
      }
    />
  );
}
