/**
 * Test — bằng chứng của kết quả giao qua route mock (✅ chốt lại 04/12/2026; hợp đồng P5 thêm `kind`): xin đường tải cho lô, PUT
 * một PDF lên "kho" mock, trả `uploadId` để gửi trong lệnh nhập thay kết quả giao / sửa kết quả. Không xin được đường tải thì trả
 * mảng rỗng.
 */

type MockCall = (
  method: string,
  url: string,
  data?: unknown,
) => Promise<{ status: number; data: unknown }>;

export async function mockEvidence(
  call: MockCall,
  shipmentId: string,
  purpose: "outcome" | "correction" = "outcome",
  kind?: string,
): Promise<string[]> {
  const path = purpose === "outcome" ? "delivery-outcome" : "delivery-outcome-correction";
  const slot = await call("POST", `/fulfillment/shipments/${shipmentId}/${path}/uploads`, {
    fileName: "bien-ban.pdf",
    contentType: "application/pdf",
    sizeBytes: 3,
    sha256: "a".repeat(64),
    ...(kind ? { kind } : {}),
  });
  // Không xin được đường tải (thiếu quyền, lô sai trạng thái): gửi không kèm file, để lệnh tự trả lỗi của nó
  if (slot.status !== 201) return [];
  // BE: ghi nhận trả `DeliveryUploadSlot` (`uploadUrl`, hợp đồng P5), sửa kết quả trả `UploadSlot` (`url`)
  const { uploadId, url, uploadUrl } = slot.data as {
    uploadId: string;
    url?: string;
    uploadUrl?: string;
  };
  const putUrl = purpose === "outcome" ? uploadUrl : url;
  if (!putUrl) throw new Error(`Slot của ${path}/uploads thiếu đường PUT`);
  await call("PUT", putUrl, new Blob(["pdf"]));
  return [uploadId];
}

/** Nhập thay "đã giao" (hợp đồng P5) cho một lô đã bàn giao — người gọi cần delivery-outcomes:UPDATE + APPROVE. */
export async function mockDeliverOnBehalf(call: MockCall, shipmentId: string, version?: number) {
  return call("POST", `/fulfillment/shipments/${shipmentId}/delivery-outcome`, {
    result: "DELIVERED",
    podUploadIds: await mockEvidence(call, shipmentId, "outcome", "POD"),
    onBehalfNote: "Tài xế gửi ảnh biên bản qua Zalo",
    ...(version === undefined ? {} : { version }),
  });
}
