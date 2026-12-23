"use client";

import Link from "next/link";

import { ADMIN_ROUTES, WORKSHOP_PERMISSIONS } from "@/constants";
import { WORKSHOP_CHOICE_LABELS as L } from "@/constants/labels-workshop";
import { useCan } from "@/lib/auth";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";

import { Section } from "./panel-parts";
import { WorkshopMatrix } from "./WorkshopMatrix";

import type { WorkshopChoiceForm } from "./useWorkshopChoice";

/**
 * Phần chọn xưởng trong thân panel: chỉ có khi kho có nhiều xưởng đang dùng và còn thiếu thùng. Kho một xưởng → không có
 * gì để chọn, tên xưởng nằm ở thanh đáy. Không có xưởng / không tải được → báo tại đây.
 */
export function WorkshopSection({ choice }: { choice: WorkshopChoiceForm }) {
  const canOpenWorkshops = useCan(WORKSHOP_PERMISSIONS.read);
  const { query, draft, setDraft, state } = choice;
  if (query.isError)
    return (
      <Alert tone="danger">
        {L.loadFailed}{" "}
        <Button type="button" variant="link" size="sm" onClick={() => void query.refetch()}>
          {L.retry}
        </Button>
      </Alert>
    );
  if (!query.data) return null;
  if (query.data.length === 0)
    return (
      <Alert tone="warning">
        {L.noWorkshop}{" "}
        {canOpenWorkshops && (
          <Link
            href={ADMIN_ROUTES.workshops}
            className="text-accent-text font-medium hover:underline"
          >
            {L.goToWorkshops}
          </Link>
        )}
      </Alert>
    );
  if (!state.choosing || !query.data.some((option) => option.lines.length > 0)) return null;
  return (
    <Section id="draw-up-workshop" title={L.options}>
      <WorkshopMatrix options={query.data} draft={draft} onChange={setDraft} />
    </Section>
  );
}
