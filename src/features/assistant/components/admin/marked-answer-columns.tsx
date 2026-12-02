import { TOOL_OUTCOME_LABELS } from "@/constants/labels-assistant";
import { ANSWER_VERDICT_LABELS, MARKED_ANSWERS_LABELS } from "@/constants/labels-assistant-admin";

import { formatDateTime } from "@/lib/format/date";

import { labelOf } from "../../selectors";
import { roleCodeLabel, toolOutcomeTone } from "../../selectors-admin";
import { AssistantChip } from "../AssistantChip";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { MarkedAnswer } from "../../types";

const L = MARKED_ANSWERS_LABELS;
const C = L.columns;
const TEXT = "text-ink-primary text-[0.8125rem] whitespace-pre-line";
const MUTED = "text-ink-tertiary text-[0.8125rem]";

/** Công cụ trợ lý đã gọi: tên công cụ (chỉ phần này mono) + kết quả, tông ở chấm (contract §5.1 `tools[]`). */
function ToolChips({ tools }: { tools: MarkedAnswer["tools"] }) {
  if (tools.length === 0) return <span className={MUTED}>{L.noTools}</span>;
  return (
    <ul className="flex flex-wrap gap-1">
      {tools.map((call, index) => (
        <li key={`${call.step}-${call.tool}-${index}`}>
          <AssistantChip
            tone={toolOutcomeTone(call.outcome)}
            label={
              <>
                <span className="font-mono">{call.tool}</span>
                {` · ${labelOf(TOOL_OUTCOME_LABELS, call.outcome)}`}
              </>
            }
          />
        </li>
      ))}
    </ul>
  );
}

/** Ai chấm: vai trò và kho, không bao giờ tên (contract §5.1); hai danh sách rỗng với đánh giá trước 27/11. */
function Rater({ roles, warehouses }: { roles: string[]; warehouses: string[] }) {
  return (
    <div className="flex flex-col gap-0.5 text-[0.8125rem]">
      <span className="text-ink-primary">
        {roles.length > 0 ? roles.map(roleCodeLabel).join(", ") : L.unknownRater}
      </span>
      <span className="text-ink-tertiary font-mono text-xs">
        {warehouses.length > 0 ? warehouses.join(", ") : L.allWarehouses}
      </span>
    </div>
  );
}

/** Cột của "Câu trả lời bị chấm" — không cột nào hiện id (`feedbackId`, `messageId` chỉ dùng làm key). */
export const MARKED_ANSWER_COLUMNS: ColumnDef<MarkedAnswer>[] = [
  {
    key: "question",
    header: C.question,
    className: "min-w-56 max-w-72",
    cell: (row) =>
      row.question ? (
        <p className={`${TEXT} line-clamp-3`}>{row.question}</p>
      ) : (
        <span className={MUTED}>{L.noQuestion}</span>
      ),
  },
  {
    key: "answer",
    header: C.answer,
    className: "min-w-64 max-w-96",
    // Rút gọn 3 dòng; câu đầy đủ nằm trong ca kiểm thử sao chép từ menu "⋯"
    cell: (row) => (
      <p className="text-ink-secondary line-clamp-3 text-[0.8125rem] whitespace-pre-line">
        {row.answer}
      </p>
    ),
  },
  {
    key: "verdict",
    header: L.verdict,
    className: "whitespace-nowrap",
    cell: (row) => (
      <AssistantChip
        tone={row.verdict === "DOWN" ? "danger" : row.verdict === "UP" ? "positive" : "neutral"}
        label={labelOf(ANSWER_VERDICT_LABELS, row.verdict)}
      />
    ),
  },
  {
    key: "tools",
    header: C.tools,
    className: "min-w-48",
    cell: (row) => <ToolChips tools={row.tools} />,
  },
  {
    key: "comment",
    header: C.comment,
    className: "min-w-48 max-w-72",
    cell: (row) =>
      row.comment ? (
        <p className={`${TEXT} line-clamp-3`}>{row.comment}</p>
      ) : (
        <span className={MUTED}>{L.noComment}</span>
      ),
  },
  {
    key: "rater",
    header: C.rater,
    className: "min-w-40",
    cell: (row) => <Rater roles={row.raterRoles} warehouses={row.raterWarehouses} />,
  },
  {
    key: "givenAt",
    header: C.givenAt,
    className: "min-w-36 whitespace-nowrap",
    cell: (row) => (
      <span className="text-ink-secondary text-[0.8125rem] tabular-nums">
        {formatDateTime(row.givenAt)}
      </span>
    ),
  },
];
