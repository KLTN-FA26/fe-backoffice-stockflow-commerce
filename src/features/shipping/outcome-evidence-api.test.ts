/**
 * Bằng chứng kết quả giao (BE `DeliveryOutcomeEvidenceController`): `…/delivery-outcome/uploads` trả `DeliveryUploadSlot`
 * (đường PUT tên `uploadUrl`, hợp đồng P5), `…/delivery-outcome-correction/uploads` trả `UploadSlot` (`url`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { storageClient } from "@/lib/api/direct-upload";

import { uploadOutcomeEvidence } from "./outcome-evidence-api";

// Băm SHA-256 có test riêng (`direct-upload.test.ts`); ở đây chỉ cần một digest cố định
beforeEach(() => {
  vi.spyOn(crypto.subtle, "digest").mockResolvedValue(new Uint8Array(32).buffer);
});
afterEach(() => vi.restoreAllMocks());

const file = new File(["x"], "bien-ban.jpg", { type: "image/jpeg" });
const SLOT = { uploadId: "u-1", method: "PUT", headers: { "Content-Type": "image/jpeg" } };
const PUT_URL = "https://bucket.s3.amazonaws.com/incoming/u-1";

describe("uploadOutcomeEvidence", () => {
  it("ghi nhận kết quả giao: đọc `uploadUrl` của DeliveryUploadSlot rồi PUT tới đó, trả uploadId", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { ...SLOT, uploadUrl: PUT_URL } });
    const put = vi.spyOn(storageClient, "request").mockResolvedValue({ status: 200 });

    const id = await uploadOutcomeEvidence({
      shipmentId: "s-1",
      purpose: "outcome",
      kind: "POD",
      file,
    });

    expect(id).toBe("u-1");
    expect(post).toHaveBeenCalledWith(
      expect.stringMatching(/\/shipments\/s-1\/delivery-outcome\/uploads$/),
      expect.objectContaining({ fileName: "bien-ban.jpg", kind: "POD" }),
      expect.anything(),
    );
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ method: "PUT", url: PUT_URL }));
  });

  it("sửa kết quả: đọc `url` của UploadSlot", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: { ...SLOT, url: PUT_URL } });
    const put = vi.spyOn(storageClient, "request").mockResolvedValue({ status: 200 });

    const id = await uploadOutcomeEvidence({ shipmentId: "s-1", purpose: "correction", file });

    expect(id).toBe("u-1");
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ url: PUT_URL }));
  });
});
