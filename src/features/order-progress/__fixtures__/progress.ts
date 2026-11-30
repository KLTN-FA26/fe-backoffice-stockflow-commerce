/** Fixture đúng hình BE `ProductionProgressResponse` (HOP-DONG-API-1 §C-G G-1, sau khi interceptor bóc envelope). */

/** Một đợt giao: đang chờ hàng, trễ, có đơn sản xuất, có vòng mẫu chờ khách đã vượt số vòng miễn phí. */
export function progressRow(patch: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    orderId: "so-1",
    orderNumber: "SO-2026-0042",
    orderStatus: "AWAITING_STOCK",
    customerId: "cus-1",
    customerCode: "KH-001",
    customerName: "Công ty Bao Bì An Phát",
    salesOwnerId: "u-sale",
    salesOwnerName: "Nguyễn Văn Sale",
    batchId: "batch-2",
    batchSeq: 2,
    windowStart: "2026-12-10",
    windowEnd: "2026-12-15",
    batchState: "AWAITING_STOCK",
    late: true,
    shippingWarehouseId: "wh-hn",
    shippingWarehouseName: "Kho Hà Nội",
    lines: [{ orderLineId: "l-1", sku: "CUP-12OZ", cartons: 8, heldCartons: 3 }],
    productionOrder: {
      id: "po-1",
      code: "PRD-20261120-0001",
      status: "SAMPLE_PENDING",
      needByDate: "2026-12-05",
      expectedCompletionDate: "2026-12-08",
      cartons: 100,
      receivedCartons: 40,
    },
    sampleRound: {
      roundNo: 3,
      openedAt: "2026-11-25T03:00:00Z",
      freeRounds: 2,
      countedRounds: 3,
      freeRoundsExceeded: true,
    },
    alerts: [{ type: "AT_RISK", since: "2026-11-26T03:00:00Z" }],
    ...patch,
  };
}

export function progressResponse(
  rows: readonly Record<string, unknown>[],
  orderCount = rows.length,
) {
  return {
    rows: {
      items: rows,
      page: 0,
      size: 15,
      totalElements: rows.length,
      totalPages: rows.length ? 1 : 0,
      hasNext: false,
      hasPrevious: false,
    },
    orderCount,
  };
}

/**
 * BE `LatestSampleRound` (ProductionProgressService, đang làm ở nhánh sửa BE-1): vòng 3 khách yêu cầu in lại, kèm ghi
 * chú, một ảnh và một video; trường null bị bỏ (`physicalSampleSentOn`).
 */
export const latestSampleRound = {
  id: "round-3",
  roundNo: 3,
  state: "REPRINT_REQUESTED",
  openedAt: "2026-11-25T03:00:00Z",
  answeredAt: "2026-11-26T04:00:00Z",
  customerNote: "Logo lệch trái 2 mm, in lại giúp",
  media: [
    {
      id: "m-photo",
      fileName: "mau-vong-3.jpg",
      contentType: "image/jpeg",
      sizeBytes: 182_000,
      video: false,
      uploadedAt: "2026-11-25T03:01:00Z",
    },
    {
      id: "m-video",
      fileName: "mau-vong-3.mp4",
      contentType: "video/mp4",
      sizeBytes: 4_200_000,
      video: true,
      uploadedAt: "2026-11-25T03:02:00Z",
    },
  ],
};

/** Đường xem ảnh của một tệp trong `latestSampleRound` (BE `ProductionSampleRoundController.view`). */
export const sampleMediaPath = (mediaId: string) =>
  `/production-orders/po-1/sample-rounds/round-3/media/${mediaId}/view-url`;
