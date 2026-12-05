"use client";

import { MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";

import { WORKSPACE_PATHS } from "@/constants";
import { WAREHOUSE_FLOOR_LABELS as L } from "@/constants/warehouse-floor";

import { nextPickTask } from "../selectors";
import { floorPath } from "./floor-rows";

import type { ReactNode } from "react";
import type { WarehouseFloor } from "../types";

const ProgressRing = dynamic(() => import("./charts/ProgressRing"), {
  ssr: false,
  loading: () => <div className="size-24" />,
});

interface HeroContent {
  kind: string;
  heading: ReactNode;
  detail: ReactNode;
  done: number;
  total: number;
  action: string;
  href: string;
}

function contentOf(floor: WarehouseFloor): HeroContent | null {
  const trip = floor.myPutawayTrip;
  if (trip) {
    return {
      kind: L.next.trip,
      heading:
        trip.nextStop?.locationCode ?? (trip.status === "LOADING" ? L.trip.loading : L.trip.title),
      detail: (
        <span className="flex flex-col gap-2">
          <span>{L.trip.progress(trip.placed, trip.cartons, trip.onCart)}</span>
          {trip.nextStop?.lpns?.length ? (
            <span className="flex flex-wrap gap-1.5" aria-label={L.next.lpns}>
              {trip.nextStop.lpns.map((lpn) => (
                <span
                  key={lpn}
                  className="border-border-default bg-bg-subtle text-ink-primary rounded-[var(--r-sm)] border px-2 py-0.5 font-mono text-xs"
                >
                  {lpn}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      ),
      done: trip.placed,
      total: trip.cartons,
      action: L.next.resumeTrip,
      href: floorPath(floor, WORKSPACE_PATHS.myTrip),
    };
  }
  const session = floor.myPackingSession;
  if (session) {
    return {
      kind: L.next.packing,
      heading: session.orderNumber ?? session.taskNumber,
      detail: L.packing.progress(
        session.checkedCartons ?? 0,
        session.labeledCartons ?? 0,
        session.cartons,
      ),
      done: session.checkedCartons ?? 0,
      total: session.cartons,
      action: L.next.resumePacking,
      href: floorPath(floor, WORKSPACE_PATHS.packingTask(session.taskId)),
    };
  }
  const task = nextPickTask(floor.myPickTasks?.items);
  if (!task) return null;
  return {
    kind: L.next.pick,
    heading: task.orderNumber ?? task.taskNumber,
    detail: task.taskNumber,
    done: task.pickedCartons,
    total: task.cartons,
    action: L.next.openPick,
    href: floorPath(floor, WORKSPACE_PATHS.pickingTask(task.taskId)),
  };
}

/** Điểm nhấn của màn: MỘT việc nên làm ngay, chữ lớn, nút lớn — nhìn một giây là biết đi đâu. */
export function NextUpHero({ floor }: { floor: WarehouseFloor }) {
  const content = contentOf(floor);
  return (
    <section
      aria-label={L.next.title}
      className="bg-bg-surface border-border-default flex h-full flex-col gap-4 rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-[var(--card-shadow)] lg:flex-row lg:items-center"
    >
      {content ? (
        <>
          {content.total > 0 && (
            <div className="relative grid size-24 shrink-0 place-items-center self-center lg:self-auto">
              <ProgressRing done={content.done} total={content.total} size={96} />
              <span className="absolute inset-0 grid place-items-center text-center">
                <span>
                  <span className="text-ink-primary font-display text-xl font-semibold tabular-nums">
                    {content.done}
                  </span>
                  <span className="text-ink-tertiary text-xs tabular-nums">/{content.total}</span>
                  <span className="sr-only">{L.next.ring(content.done, content.total)}</span>
                </span>
              </span>
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-ink-secondary flex items-center gap-1.5 text-xs">
              <MapPin className="text-dot-info size-3.5" aria-hidden />
              {content.kind}
            </span>
            <p className="text-ink-primary font-display text-xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">
              {content.heading}
            </p>
            <div className="text-ink-secondary text-[0.8125rem]">{content.detail}</div>
          </div>
          <Link
            href={content.href}
            className="bg-brand text-ink-inverse hover:bg-brand-hover focus-visible:ring-border-strong inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--action-radius)] px-5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
          >
            {content.action}
          </Link>
        </>
      ) : (
        <div className="flex flex-col gap-1 py-6">
          <p className="text-ink-primary text-lg font-semibold">{L.next.idle}</p>
          <p className="text-ink-secondary text-sm">{L.next.idleHint}</p>
        </div>
      )}
    </section>
  );
}
