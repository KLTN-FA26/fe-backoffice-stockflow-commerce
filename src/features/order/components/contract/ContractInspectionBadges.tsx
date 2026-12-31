import { CONTRACT_ESIGN_LABELS as L } from "@/constants/contract-esign";

import { StatusTag } from "@/components/shared/StatusTag";

import type { ContractInspection } from "../../sales-contract-esign-schemas";

/** Kết quả kiểm bản ký số do BE đọc — mỗi kết quả một nhãn ngắn. */
export function ContractInspectionBadges({ inspection }: { inspection: ContractInspection }) {
  if (inspection.kind !== "DIGITAL" && inspection.kind !== "SCAN")
    return <StatusTag tone="danger">Không đọc được chữ ký số</StatusTag>;
  const digital = inspection.kind === "DIGITAL";
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {inspection.kind === "SCAN" && <StatusTag>{L.scan}</StatusTag>}
      {digital && inspection.valid && <StatusTag tone="positive">{L.valid}</StatusTag>}
      {digital && inspection.valid === false && (
        <StatusTag tone="danger">Chữ ký số không hợp lệ</StatusTag>
      )}
      {inspection.matchesSentDocument && <StatusTag tone="positive">{L.matches}</StatusTag>}
      {digital && inspection.matchesSentDocument === false && (
        <StatusTag tone="danger">Không khớp bản đã gửi</StatusTag>
      )}
      {digital && inspection.coversWholeDocument === false && (
        <StatusTag tone="danger">Chữ ký không phủ toàn bộ tài liệu</StatusTag>
      )}
      {inspection.chainChecked === false && <StatusTag tone="warning">{L.chain}</StatusTag>}
    </span>
  );
}
