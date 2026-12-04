/**
 * Test — bằng chứng của kết quả giao qua route mock (✅ chốt lại 04/12/2026): xin đường tải cho lô, PUT một PDF lên "kho"
 * mock, trả `uploadId` để gửi trong `evidenceUploadIds` của lệnh ghi nhận đã giao / sửa kết quả. Không xin được đường
 * tải thì trả mảng rỗng.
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
): Promise<string[]> {
  const path = purpose === "outcome" ? "delivery-outcome" : "delivery-outcome-correction";
  const slot = await call("POST", `/fulfillment/shipments/${shipmentId}/${path}/uploads`, {
    fileName: "bien-ban.pdf",
    contentType: "application/pdf",
    sizeBytes: 3,
    sha256: "a".repeat(64),
  });
  // Không xin được đường tải (thiếu quyền, lô sai trạng thái): gửi không kèm file, để lệnh tự trả lỗi của nó
  if (slot.status !== 201) return [];
  const { uploadId, url } = slot.data as { uploadId: string; url: string };
  await call("PUT", url, new Blob(["pdf"]));
  return [uploadId];
}
