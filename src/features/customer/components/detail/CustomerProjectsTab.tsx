"use client";

import Link from "next/link";
import { FolderKanban, ListChecks } from "lucide-react";

import { ADMIN_ROUTES } from "@/constants";
import { CUSTOMER_RELATED_LABELS } from "@/constants/labels-customer-related";
import { useCustomerDesignProjects } from "@/lib/references/customer-projects";
import { CELL, StackText, ToneDot } from "@/components/shared/column-helpers";
import { DataTable } from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { Skeleton } from "@/components/shared/Skeleton";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerDesignProject } from "@/lib/references/customer-projects";

const L = CUSTOMER_RELATED_LABELS.projects;
const IN_TABLE_EMPTY = "rounded-none border-0 bg-transparent py-10 whitespace-normal";

/**
 * Back office không có trang riêng của một dự án: dòng mở các yêu cầu báo giá của dự án đó (hộp yêu cầu lọc theo khách +
 * `projectId`, flow audit 2026-12-03 §3) — nơi Sale làm việc với dự án.
 */
const requestsOf = (customerId: string, project: CustomerDesignProject) =>
  `${ADMIN_ROUTES.designProjectQuoteRequests.list}?${new URLSearchParams({
    customerId,
    projectId: project.id,
  }).toString()}`;

function columns(customerId: string): ColumnDef<CustomerDesignProject>[] {
  return [
    {
      key: "name",
      header: L.col.name,
      cell: (row) => (
        <StackText
          main={
            <Link
              href={requestsOf(customerId, row)}
              title={row.name}
              className={`${CELL.name} text-accent-text block max-w-80 truncate hover:underline`}
            >
              {row.name}
            </Link>
          }
          sub={row.defaultProject ? L.defaultProject : undefined}
        />
      ),
    },
    {
      key: "designs",
      header: L.col.designs,
      align: "right",
      cell: (row) => <span className={CELL.number}>{row.approvedDesigns.length}</span>,
    },
    {
      key: "status",
      header: L.col.status,
      cell: (row) => (
        <ToneDot
          tone={row.status === "ACTIVE" ? "positive" : "muted"}
          label={L.status[row.status] ?? row.status}
        />
      ),
    },
    rowActionsColumn<CustomerDesignProject>((row) => ({
      label: L.actionsOf(row.name),
      actions: [{ label: L.openRequests, icon: ListChecks, href: requestsOf(customerId, row) }],
    })),
  ];
}

/**
 * Dự án thiết kế của khách (HOP-DONG-API-B §B5, `GET /customers/{id}/design-projects`, dự án đang dùng): bảng trong tab,
 * chỉ đọc. BE trả trọn danh sách (không phân trang) → bảng phân trang ở FE.
 */
export function CustomerProjectsTab({ customerId }: { customerId: string }) {
  const query = useCustomerDesignProjects(customerId);
  if (query.isError)
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {L.loadError}{" "}
        <button type="button" className="underline" onClick={() => void query.refetch()}>
          {L.retry}
        </button>
      </p>
    );
  if (query.isPending) return <Skeleton className="h-40" />;
  return (
    <div className="space-y-2">
      <p className="text-ink-secondary text-[0.8125rem] tabular-nums">
        {L.total(query.data.length, L.noun)}
      </p>
      <DataTable
        data={query.data}
        columns={columns(customerId)}
        rowKey={(row) => row.id}
        emptyState={
          <EmptyState
            className={IN_TABLE_EMPTY}
            icon={<FolderKanban className="size-8" />}
            title={L.empty}
            description={L.emptyHint}
          />
        }
      />
    </div>
  );
}
