"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import { useState } from "react";

import { FREIGHT_OVERRUN_LABELS as L } from "@/constants/labels-freight";

import { Button } from "@/components/ui/button";

import {
  ApproveFreightOverrunDialog,
  RejectFreightOverrunDialog,
} from "./FreightOverrunDecisionDialogs";

import type { FreightOverrunAction } from "../lifecycle";
import type { FreightOverrunReview } from "../types";

type Open = FreightOverrunAction | null;

/** Nút theo `allowedFreightOverrunActions` — duyệt trước, từ chối (nguy hiểm) sau. Trạng thái kết thúc → không nút nào. */
export function FreightOverrunActions({
  review,
  actions,
}: {
  review: FreightOverrunReview;
  actions: readonly FreightOverrunAction[];
}) {
  const [open, setOpen] = useState<Open>(null);
  if (actions.length === 0) return null;
  const close = () => setOpen(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.includes("approve") && (
        <Button size="sm" onClick={() => setOpen("approve")}>
          <CheckCircle2 className="size-3.5" aria-hidden /> {L.approve}
        </Button>
      )}
      {actions.includes("reject") && (
        <Button
          size="sm"
          variant="ghost"
          className="text-danger hover:text-danger"
          onClick={() => setOpen("reject")}
        >
          <XCircle className="size-3.5" aria-hidden /> {L.reject}
        </Button>
      )}
      {open === "approve" && <ApproveFreightOverrunDialog review={review} onClose={close} />}
      {open === "reject" && <RejectFreightOverrunDialog review={review} onClose={close} />}
    </div>
  );
}
