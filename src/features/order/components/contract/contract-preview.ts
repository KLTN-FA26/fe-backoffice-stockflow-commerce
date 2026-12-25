import { openBlob } from "@/lib/files/open-blob";

import { getContractPreview } from "../../sales-contract-api";

import type { SalesContract } from "../../sales-contract-schemas";

/** "Xem bản hợp đồng": mở PDF nháp ở tab mới (`GET /orders/{id}/contract/preview`). */
export async function openContractPreview(
  contract: Pick<SalesContract, "orderId" | "contractNumber">,
): Promise<void> {
  openBlob(await getContractPreview(contract.orderId), `${contract.contractNumber}.pdf`);
}
