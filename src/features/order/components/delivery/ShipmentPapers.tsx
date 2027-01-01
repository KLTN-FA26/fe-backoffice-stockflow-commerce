import { cn } from "cn";
import { Download } from "lucide-react";

import { UI_LABELS } from "@/constants";
import { DOC_CELL, DOC_GROUP_CLASS } from "@/components/shared/DocumentTable";
import { Button } from "@/components/ui/button";

import type {
  DeliveryDocument,
  DeliveryDocumentKind,
  ShipmentDocuments,
} from "../../delivery-documents-api";

const D = UI_LABELS.shipping.afterHandover.documents;

interface DocumentRow {
  key: string;
  kind: DeliveryDocumentKind;
  name: string;
  /** Which trip and waybill the paper belongs to. */
  note: string | null;
  files: readonly DeliveryDocument[];
  empty: string;
}

/** The papers of one lot in the order they are written: the signed delivery note, then the waybill of every trip. */
function rowsOf(shipment: ShipmentDocuments): DocumentRow[] {
  return [
    {
      key: "pod",
      kind: "pod-files",
      name: D.pod,
      note: null,
      files: shipment.podFiles,
      empty: D.noPod,
    },
    ...shipment.vehicles.map((vehicle) => ({
      key: vehicle.loadId,
      kind: "waybill-files" as const,
      name: D.waybillFile,
      note: [
        `${D.vehicle} ${vehicle.loadCode}`,
        vehicle.waybillNo && `${D.waybillNo} ${vehicle.waybillNo}`,
      ]
        .filter(Boolean)
        .join(" · "),
      files: vehicle.waybillFiles,
      empty: D.noWaybillFile,
    })),
  ];
}

function FileLine({
  file,
  pending,
  onDownload,
}: {
  file: DeliveryDocument;
  pending: boolean;
  onDownload: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="text-ink-primary min-w-0 truncate" title={file.fileName}>
        {file.fileName}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={onDownload}
        aria-label={`${D.download} ${file.fileName}`}
      >
        <Download className="size-3.5" /> {D.download}
      </Button>
    </li>
  );
}

/** The papers of one lot: its code once at the left, one row per paper, a download button on every file. */
export function ShipmentPapers({
  shipment,
  opening,
  onDownload,
}: {
  shipment: ShipmentDocuments;
  /** The file whose link is being fetched. */
  opening: string | null;
  onDownload: (kind: DeliveryDocumentKind, fileId: string) => void;
}) {
  const rows = rowsOf(shipment);
  return (
    <tbody className={DOC_GROUP_CLASS}>
      {rows.map((row, index) => (
        <tr key={row.key}>
          {index === 0 && (
            <th
              scope="rowgroup"
              rowSpan={rows.length}
              className={cn(
                DOC_CELL.td,
                DOC_CELL.code,
                "text-ink-primary text-left text-[0.8125rem] font-medium break-words",
              )}
            >
              {shipment.shipmentCode}
            </th>
          )}
          <td className={DOC_CELL.td}>
            {row.name}
            {row.note && <span className={DOC_CELL.sub}>{row.note}</span>}
          </td>
          <td className={DOC_CELL.td}>
            {row.files.length === 0 ? (
              <span className={DOC_CELL.empty}>{row.empty}</span>
            ) : (
              <ul className="space-y-1.5">
                {row.files.map((file) => (
                  <FileLine
                    key={file.fileId}
                    file={file}
                    pending={opening === file.fileId}
                    onDownload={() => onDownload(row.kind, file.fileId)}
                  />
                ))}
              </ul>
            )}
          </td>
        </tr>
      ))}
    </tbody>
  );
}
