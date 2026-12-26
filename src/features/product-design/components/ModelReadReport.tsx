import { PRINT_CONFIG_SCREEN_LABELS } from "@/constants/labels-print-config";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { usePrintMaterials } from "@/lib/references/print-materials";

import { printAreaName } from "../model3d/print-area-name";
import { measuredRows } from "./default-rows";
import { formatMm } from "./format-mm";
import { ValueTable } from "./ValueTable";

import type { MeasuredFile, PrintPart } from "./use-glb-reading";

const TEXT = PRINT_CONFIG_SCREEN_LABELS.report;
const SIZE = TEXT.sizeLabels;

/** Each figure of a print part on its own line, or `null` when the file gave none. */
function partFigures({ shape }: PrintPart): { label: string; value: string }[] | null {
  if (shape === null) return null;
  if (shape.kind === "band") {
    return [
      { label: SIZE.top, value: formatMm(shape.topDiameterMm) },
      { label: SIZE.bottom, value: formatMm(shape.bottomDiameterMm) },
      { label: SIZE.height, value: formatMm(shape.topYMm - shape.bottomYMm) },
    ];
  }
  const width = { label: SIZE.width, value: formatMm(shape.widthMm) };
  return shape.kind === "panel"
    ? [width, { label: SIZE.depth, value: formatMm(shape.depthMm) }]
    : [width, { label: SIZE.height, value: formatMm(shape.heightMm) }];
}

/** The figures as a small label / value list, values right-aligned so they line up from row to row. */
function PartSize({ part }: { part: PrintPart }) {
  const figures = partFigures(part);
  if (figures === null) return <span className="text-ink-tertiary">{TEXT.unreadSize}</span>;
  return (
    <dl className="grid w-max grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
      {figures.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-ink-tertiary">{label}</dt>
          <dd className="text-ink-primary text-right tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * What was read from the file: the kind, the figures it gave (read-only: never typed by hand) and each print part
 * with its size. A bag or a box that could not be sized as a whole has no figures but still shows the size of every
 * face. The values the file cannot tell are not repeated here: they are the form "Số không lấy từ file 3D" right below.
 */
export function ModelReadReport({ result }: { result: MeasuredFile }) {
  const materials = usePrintMaterials();
  const kind = result.kind === null ? null : PRINT_CONFIG_SCREEN_LABELS.kinds[result.kind];
  return (
    <section aria-labelledby="print-config-report" className="space-y-3">
      <div>
        <h3 id="print-config-report" className="text-ink-primary text-sm font-semibold">
          {kind === null ? TEXT.unknownKind : TEXT.recognized(kind)}
        </h3>
        <p className="text-ink-tertiary text-xs">{TEXT.fileName(result.fileName)}</p>
      </div>

      {result.model !== null && (
        <ValueTable
          caption={TEXT.measuredTitle}
          rows={measuredRows(result.model, materials.data)}
        />
      )}

      {result.parts.length > 0 && (
        <div className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]">
          <Table>
            <caption className="text-ink-primary pb-2 text-left text-sm font-semibold">
              {TEXT.partsTitle}
            </caption>
            <TableHeader>
              <TableRow>
                <TableHead>{TEXT.partColumns.part}</TableHead>
                <TableHead>{TEXT.partColumns.name}</TableHead>
                <TableHead>{TEXT.partColumns.size}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.parts.map((part, index) => (
                <TableRow key={`${index}-${part.printAreaCode}-${part.meshName}`}>
                  <TableCell className="text-ink-primary">
                    {printAreaName(part.printAreaCode, result.kind)}
                  </TableCell>
                  <TableCell className="text-ink-secondary font-mono">{part.meshName}</TableCell>
                  <TableCell className="py-2 align-top">
                    <PartSize part={part} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
