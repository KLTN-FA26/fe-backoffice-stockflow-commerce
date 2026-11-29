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
