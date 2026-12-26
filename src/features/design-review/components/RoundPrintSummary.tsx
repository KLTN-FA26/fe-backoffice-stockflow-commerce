"use client";

import Link from "next/link";

import {
  ADMIN_ROUTES,
  DESIGN_ARTIFACT_ROLE_LABELS,
  PRINT_SUMMARY_LABELS as S,
  PRINT_SUMMARY_STAGE_LABELS,
} from "@/constants";

import { printLayoutName } from "@/lib/domain/print-layout";

import { useProjectPrintSummary } from "@/features/design-review/print-summary";

import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { CELL } from "@/components/shared/column-helpers";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { ProjectPrintSummary } from "@/features/design-review/print-summary";

type MethodRow = ProjectPrintSummary["byMethod"][number];
type DesignRow = ProjectPrintSummary["designs"][number];

const num = (value: number) => <span className={CELL.number}>{value}</span>;

const METHOD_COLUMNS: ColumnDef<MethodRow>[] = [
  { key: "method", header: S.colMethod, cell: (r) => r.methodName ?? S.noMethod },
  { key: "designs", header: S.colDesigns, align: "right", cell: (r) => num(r.designs) },
  {
    key: "waiting",
    header: S.colWaiting,
    align: "right",
    cell: (r) => num(r.byStage.WAITING_FOR_REVIEW ?? 0),
  },
  {
    key: "approved",
    header: S.colApproved,
    align: "right",
    cell: (r) => num(r.byStage.APPROVED ?? 0),
  },
  { key: "flags", header: S.colFlags, align: "right", cell: (r) => num(r.reviewFlags) },
  { key: "sources", header: S.colSources, align: "right", cell: (r) => num(r.sourceFiles) },
];

const DESIGN_COLUMNS: ColumnDef<DesignRow>[] = [
  {
    key: "name",
    header: S.colDesign,
    cell: (r) => (
      <Link
        href={ADMIN_ROUTES.designs.detail(r.designId)}
        className="text-accent-text font-medium hover:underline"
      >
        {r.name}
      </Link>
    ),
  },
  { key: "stage", header: S.colStage, cell: (r) => PRINT_SUMMARY_STAGE_LABELS[r.stage] ?? r.stage },
  {
    key: "method",
    header: S.colMethod,
    cell: (r) =>
      r.methodName
        ? `${r.methodName} · ${printLayoutName(r.layout ?? "", r.modelKind)}`
        : S.noMethod,
  },
  {
    key: "colours",
    header: S.colColours,
    align: "right",
    cell: (r) => (
      <span className={`${CELL.name} tabular-nums`}>
        {S.coloursText(r.machineColourCount ?? null, r.confirmedColourCount ?? null)}
      </span>
    ),
  },
  {
    key: "plates",
    header: S.colPlates,
    align: "right",
    cell: (r) => <span className={CELL.number}>{r.confirmedPlateCount ?? "—"}</span>,
  },
  { key: "flags", header: S.colFlags, align: "right", cell: (r) => num(r.reviewFlagCount) },
  {
    key: "files",
    header: S.colFiles,
    className: "whitespace-normal",
    cell: (r) =>
      r.fileRoles.map((role) => DESIGN_ARTIFACT_ROLE_LABELS[role] ?? role).join(", ") || "—",
  },
  { key: "sources", header: S.colSources, align: "right", cell: (r) => num(r.sourceFileCount) },
];

/**
 * Tổng hợp in theo dự án (FE-02 §B8, FE-01 §3.2 bước 9): mỗi cách in có bao nhiêu bản, bao nhiêu cờ, tệp nguồn; số bản
 * còn ở khách / chờ Sale (chỉ đếm). Số màu: đã xác nhận (kèm số máy đếm) với bản đã duyệt, máy đếm với bản chờ.
 */
export function RoundPrintSummary({ projectId, enabled }: { projectId: string; enabled: boolean }) {
  const query = useProjectPrintSummary(projectId, enabled);
  if (!enabled) return null;
  if (query.isError)
    return (
      <DetailPanel title={S.title}>
        <p className="text-ink-tertiary text-[0.8125rem]">{S.unavailable}</p>
      </DetailPanel>
    );
  if (!query.data) return null;
  const summary = query.data;
  return (
    <DetailPanel
      title={S.title}
      description={S.description(summary.withCustomer, summary.waitingForSales)}
      flush
      className="mb-5"
    >
      {summary.designs.length === 0 ? (
        <p className="text-ink-tertiary px-4 py-4 text-[0.8125rem]">{S.empty}</p>
      ) : (
        <div className="space-y-0">
          <p className="text-ink-primary px-4 pt-3 text-[0.8125rem] font-medium">{S.byMethod}</p>
          <DataTable
            className="rounded-none border-0 shadow-none"
            data={summary.byMethod}
            columns={METHOD_COLUMNS}
            rowKey={(r) => r.methodCode ?? "none"}
            pageSize={20}
          />
          <p className="text-ink-primary border-t border-(--table-line) px-4 pt-3 text-[0.8125rem] font-medium">
            {S.designs}
          </p>
          <DataTable
            className="rounded-none border-0 shadow-none"
            data={summary.designs}
            columns={DESIGN_COLUMNS}
            rowKey={(r) => r.designId}
            pageSize={20}
          />
        </div>
      )}
    </DetailPanel>
  );
}
