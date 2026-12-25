import { CHAT_REPORT_LABELS as L } from "@/constants/labels-chat-report";

import { formatFixed, formatNumber } from "@/lib/format/number";

import { CELL } from "@/components/shared/column-helpers";

import { unassignedConversations } from "../selectors-report";

import type { ReactNode } from "react";
import type { ColumnDef } from "@/components/shared/DataTable";
import type { AgentFigures, ChatAgentsReport } from "../schemas";

const count = (value: number) => formatNumber(value);
/** Trung bình chưa có dữ liệu → "—", không phải 0. */
const average = (value: number | null) => (value === null ? "—" : formatFixed(value, 1));

type FigureKey = Exclude<keyof typeof L.columns, "agent">;

/** One reading per figure, for a Sale's row and for the total row alike. */
const FIGURES: Record<
  FigureKey,
  { of: (row: AgentFigures) => number | null; show: (value: number | null) => string }
> = {
  conversations: { of: (r) => r.conversations, show: (v) => count(v ?? 0) },
  answered: { of: (r) => r.answered, show: (v) => count(v ?? 0) },
  firstResponse: { of: (r) => r.averageFirstResponseMinutes, show: average },
  overdue: { of: (r) => r.firstResponsesOverdue, show: (v) => count(v ?? 0) },
  resolved: { of: (r) => r.resolved, show: (v) => count(v ?? 0) },
  resolution: { of: (r) => r.averageResolutionHours, show: average },
  csatAverage: { of: (r) => r.csatAverage, show: average },
  csatCount: { of: (r) => r.csatCount, show: (v) => count(v ?? 0) },
};
const FIGURE_KEYS = Object.keys(FIGURES) as FigureKey[];

const text = (key: FigureKey, row: AgentFigures) => {
  const figure = FIGURES[key];
  return figure.show(figure.of(row));
};

/** Mỗi Sale một dòng, sắp xếp được theo mọi con số; trung bình chưa có ("—") xếp như số nhỏ nhất. */
export const AGENT_COLUMNS: ColumnDef<AgentFigures>[] = [
  {
    key: "agent",
    header: L.columns.agent,
    sortable: true,
    compare: (a, b) => (a.agentName ?? "").localeCompare(b.agentName ?? "", "vi"),
    className: "min-w-[11rem]",
    cell: (row) => <span className={CELL.name}>{row.agentName ?? "—"}</span>,
  },
  ...FIGURE_KEYS.map((key): ColumnDef<AgentFigures> => ({
    key,
    header: L.columns[key],
    // Long headers over short figures: on one line the nine columns ask for more than a 1440 px window holds
    wrapHeader: true,
    align: "right",
    sortable: true,
    compare: (a, b) => (FIGURES[key].of(a) ?? -1) - (FIGURES[key].of(b) ?? -1),
    cell: (row) => <span className={CELL.number}>{text(key, row)}</span>,
  })),
];

/** Dòng "Tất cả" của BE; nói rõ khi nó đếm cả hội thoại chưa có Sale, để không ai cộng các dòng rồi thấy lệch. */
export function agentTotals(report: ChatAgentsReport): Partial<Record<string, ReactNode>> {
  const unassigned = unassignedConversations(report);
  const figures = FIGURE_KEYS.map((key) => [key, text(key, report.total)] as const);
  return {
    agent: (
      <>
        {L.total}
        {unassigned > 0 && (
          <span className={`${CELL.sub} block font-normal`}>{L.unassigned(count(unassigned))}</span>
        )}
      </>
    ),
    ...Object.fromEntries(figures),
  };
}
