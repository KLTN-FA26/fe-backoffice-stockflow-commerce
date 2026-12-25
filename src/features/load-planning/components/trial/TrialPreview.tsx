import { TRIAL_LABELS, TRIAL_MAX_BOXES } from "@/constants";
import { formatNumber } from "@/lib/format";
import { Alert } from "@/components/shared/Alert";
import { CELL } from "@/components/shared/column-helpers";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { TrialParseResult } from "../../trial/trial-parse";

const L = TRIAL_LABELS.preview;
const W = TRIAL_LABELS.warnings;

/**
 * Bước 2: danh sách kiện đọc từ file (đúng thứ tự file) và cảnh báo các dòng bị bỏ (Pieces 0 / kích thước ≤ 0, như
 * `warnings` của parsers.py). Quá giới hạn kiện của một lần ước tính, hay có dòng thiếu khối lượng (docs 09 §6 edge
 * case "kiện thiếu kích thước / khối lượng": chặn tính phương án), thì báo ngay, nút chạy thử bị khoá.
 */
export function TrialPreview({ parsed, overCap }: { parsed: TrialParseResult; overCap: boolean }) {
  const { summary, skipped, lines, missingWeight } = parsed;
  return (
    <div className="space-y-3">
      <h2 className="text-ink-primary text-sm font-semibold">{L.title}</h2>
      <p className="text-ink-secondary text-[0.8125rem]">
        {L.summary(
          summary.rows,
          summary.totalPieces,
          summary.groups,
          summary.unitLabel,
          formatNumber(summary.totalWeightKg),
        )}
      </p>
      {skipped.length > 0 && (
        <Alert tone="warning" title={W.title(skipped.length)}>
          <ul className="mt-1 list-disc pl-5">
            {skipped.map((row) => (
              <li key={row.row}>
                {row.reason === "PIECES_MISSING"
                  ? W.piecesMissing(row.row)
                  : W.nonPositive(row.row)}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {overCap && <Alert tone="danger">{L.overCap(summary.totalPieces, TRIAL_MAX_BOXES)}</Alert>}
      {missingWeight.length > 0 && (
        <Alert tone="danger" title={L.missingWeightTitle}>
          {L.missingWeight(missingWeight.join(", "))}
        </Alert>
      )}
      <div className="border-border-default max-h-80 overflow-auto rounded border">
        <Table>
          <TableCaption className="sr-only">{L.caption}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>{L.name}</TableHead>
              <TableHead>{L.group}</TableHead>
              <TableHead className="text-right">{L.quantity}</TableHead>
              <TableHead className="text-right">{L.length}</TableHead>
              <TableHead className="text-right">{L.width}</TableHead>
              <TableHead className="text-right">{L.height}</TableHead>
              <TableHead className="text-right">{L.weight}</TableHead>
              <TableHead>{L.rotatable}</TableHead>
              <TableHead>{L.fill}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.sourceRow}>
                <TableCell className={CELL.name}>{line.name}</TableCell>
                <TableCell className={CELL.text}>{line.group || L.noGroup}</TableCell>
                <TableCell className={`text-right ${CELL.number}`}>
                  {formatNumber(line.quantity)}
                </TableCell>
                <TableCell className={`text-right ${CELL.number}`}>
                  {formatNumber(line.lengthMm)}
                </TableCell>
                <TableCell className={`text-right ${CELL.number}`}>
                  {formatNumber(line.widthMm)}
                </TableCell>
                <TableCell className={`text-right ${CELL.number}`}>
                  {formatNumber(line.heightMm)}
                </TableCell>
                <TableCell className={`text-right ${CELL.number}`}>
                  {line.totalWeightKg === null ? L.noGroup : formatNumber(line.totalWeightKg)}
                </TableCell>
                <TableCell className={CELL.text}>{line.rotatable ? L.yes : L.no}</TableCell>
                <TableCell className={CELL.text}>{line.fill ? L.yes : L.noGroup}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
