/**
 * Schema khớp BE PR #137: Jackson `non_null` bỏ trường null (nullish), enum khoan dung, kiểu nguyên thuỷ
 * bắt buộc — dữ liệu sai hợp đồng phải làm parse thất bại (không hạ chuẩn schema).
 */

import { describe, expect, it } from "vitest";

import {
  dispatchedLoad,
  ftlLoad,
  ftlManifest,
  ftlRow,
  loadingFtl,
  pendingUnload,
} from "./__fixtures__/ftl-load";
import { apiLoad, apiManifest, apiShipment, shipmentRow } from "./__fixtures__/load";
import { handoverWarningSchema, pendingUnloadSchema } from "./ftl-schemas";
import { beLoadPageSchema, beLoadSchema, beManifestSchema } from "./load-schemas";
import { beShipmentPageSchema, beShipmentSchema } from "./schemas";

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 15,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});

describe("chuyến xe", () => {
  it("parse chuyến với trường tuỳ chọn vắng (không có driverPhone, dispatchedAt, cancelReason…)", () => {
    const load = beLoadSchema.parse(apiLoad());
    expect(load.driverPhone).toBeUndefined();
    expect(load.dispatchedAt).toBeUndefined();
    expect(load.shipments[0]?.packages[0]).toMatchObject({ loaded: true });
    expect(load.shipments[1]?.packages[0]?.loadedAt).toBeUndefined();
  });

  it("enum lạ (BE thêm sau) → UNKNOWN thay vì làm hỏng cả trang", () => {
    const load = beLoadSchema.parse({ ...apiLoad(), status: "ON_THE_MOON" });
    expect(load.status).toBe("UNKNOWN");
    const row = beLoadPageSchema.parse(
      page([
        {
          loadId: "L",
          code: "L",
          warehouseId: "w",
          status: "LOADING",
          shipmentCount: 0,
          packageCount: 0,
          expectedPackageCount: 0,
          version: 0,
        },
      ]),
    );
    expect(row.items[0]).not.toHaveProperty("carrierName");
  });

  it("thiếu kiểu nguyên thuỷ bắt buộc (version, loaded) hoặc ngày sai định dạng → parse thất bại", () => {
    const { version: _version, ...noVersion } = apiLoad();
    expect(() => beLoadSchema.parse(noVersion)).toThrow();
    const bad = apiLoad();
    expect(() => beLoadSchema.parse({ ...bad, loadingStartedAt: "hôm qua" })).toThrow();
    const noLoaded = JSON.parse(JSON.stringify(apiLoad())) as {
      shipments: { packages: Record<string, unknown>[] }[];
    };
    delete noLoaded.shipments[0]?.packages[0]?.loaded;
    expect(() => beLoadSchema.parse(noLoaded)).toThrow();
  });

  it("trường cũ của chuyến gửi thùng (mode, COD) bị bỏ khi parse — không lọt vào dữ liệu FE", () => {
    const legacy = { ...apiLoad(), mode: "PARCEL", codTotal: 100 };
    const parsed: Record<string, unknown> = beLoadSchema.parse(legacy);
    expect(parsed).not.toHaveProperty("mode");
    expect(parsed).not.toHaveProperty("codTotal");
  });

  it("biên bản: parse đủ, mã vận đơn và kế hoạch xe tuỳ chọn", () => {
    const manifest = beManifestSchema.parse(apiManifest());
    expect(manifest).toMatchObject({
      waybillNo: "SFC-HAN-261021-001-1",
      loadPlanCode: "LP-2026-0001",
    });
    expect(beManifestSchema.parse(apiManifest({ waybillNo: undefined })).waybillNo).toBeUndefined();
    expect(manifest.dispatchedAt).toBeUndefined();
    expect(() => beManifestSchema.parse({ ...apiManifest(), printedAt: undefined })).toThrow();
  });
});

describe("lô giao", () => {
  it("danh sách lô: trạng thái lạ → UNKNOWN; chuyến vắng là bình thường", () => {
    const parsed = beShipmentPageSchema.parse(page([{ ...shipmentRow(), status: "TELEPORTED" }]));
    expect(parsed.items[0]?.status).toBe("UNKNOWN");
    expect(parsed.items[0]).not.toHaveProperty("carrierId");
    expect(parsed.items[0]?.loadId).toBeUndefined();
  });

  it("chi tiết lô kèm thùng và lịch sử; thiếu mảng thùng → thất bại", () => {
    const detail = beShipmentSchema.parse(apiShipment());
    expect(detail.packages).toHaveLength(2);
    expect(detail.timeline[0]?.status).toBe("READY_TO_DISPATCH");
    const { packages: _packages, ...incomplete } = apiShipment();
    expect(() => beShipmentSchema.parse(incomplete)).toThrow();
  });

  it("taskId tuỳ chọn ở hàng lô và ở chi tiết lô; trên chuyến cũng đọc được", () => {
    expect(beShipmentSchema.parse(apiShipment()).shipment.taskId).toBeUndefined();
    const after = beShipmentSchema.parse({
      ...apiShipment({ taskId: "task-1" }),
      taskId: "task-1",
    });
    expect(after).toMatchObject({ taskId: "task-1" });
    expect(after.shipment.taskId).toBe("task-1");
    const first = apiLoad().shipments[0];
    if (!first) throw new Error("fixture");
    const load = beLoadSchema.parse(apiLoad({ shipments: [{ ...first, taskId: "t" }] }));
    expect(load.shipments[0]?.taskId).toBe("t");
    expect(beLoadSchema.parse(apiLoad()).shipments[0]?.taskId).toBeUndefined();
  });
});

describe("chuyến là một xe của kế hoạch xếp xe", () => {
  it("parse kế hoạch, số xe, loại xe, phân xe (hợp đồng P2), đặt xe cũ, thùng cần dỡ, mã vận đơn cũ", () => {
    const load = beLoadSchema.parse(
      ftlLoad({
        pendingUnloads: [pendingUnload()],
        carrierBookingToCancel: true,
        waybillNo: "GHN-1",
        bookedAt: "2026-10-21T01:00:00Z",
      }),
    );
    expect(load).toMatchObject({
      loadPlanCode: "LP-2026-0001",
      vehicleSeq: 1,
      vehicleTypeCode: "TRUCK-1T25",
      assignedVehicle: { vehicleId: "veh-1", plate: "51C-628.14" },
      assignedDriver: { userId: "drv-1", name: "Lê Văn Xế" },
      assignedByName: "Nhân viên kho",
      bookedAt: "2026-10-21T01:00:00Z",
      carrierBookingToCancel: true,
      waybillNo: "GHN-1",
    });
    expect(load.pendingUnloads?.[0]).toMatchObject({
      labelCode: "PKG-SO-9-1",
      shipmentCode: "SO-9-S1",
    });
  });

  it("trường của xe vắng vẫn parse (chuyến chưa đặt xe, BE bỏ null)", () => {
    const load = beLoadSchema.parse(
      dispatchedLoad({ waybillNo: undefined, pendingUnloads: undefined }),
    );
    expect(load.waybillNo).toBeUndefined();
    expect(load.pendingUnloads).toBeUndefined();
    expect(load.handoverWarnings).toBeUndefined();
    expect(load.trackingMilestones).toBeUndefined();
  });

  it("mốc hành trình (hợp đồng P4): DEPARTED / ARRIVED kèm lô / RETURNED, người bấm, nhập thay + lý do; mốc cũ giữ giờ bên vận chuyển báo; mốc lạ → UNKNOWN", () => {
    const load = beLoadSchema.parse({
      ...dispatchedLoad({ status: "COMPLETED" }),
      completedAt: "2026-12-11T09:00:00Z",
      completedByName: "Quản lý kho",
      completedOnBehalf: true,
      trackingMilestones: [
        {
          milestone: "PICKED_UP",
          carrierReportedAt: "2026-12-02T02:00:00Z",
          recordedAt: "2026-12-02T02:05:00Z",
          recordedByName: "Quản lý kho",
          enteredOnBehalf: false,
        },
        // BE #569 (trước P4) gửi giờ bên vận chuyển báo ở `reportedAt`
        { milestone: "IN_TRANSIT", reportedAt: "2026-12-02T03:00:00Z" },
        {
          milestone: "DEPARTED",
          recordedAt: "2026-12-11T01:00:00Z",
          recordedByName: "Lê Văn Xế",
          enteredOnBehalf: false,
        },
        {
          milestone: "ARRIVED",
          shipmentId: "shp-SO-1-S1",
          shipmentCode: "SO-1-S1",
          recordedAt: "2026-12-11T03:00:00Z",
          recordedByName: "Quản lý kho",
          enteredOnBehalf: true,
          note: "App mất sóng",
        },
        { milestone: "RETURNED", recordedAt: "2026-12-11T09:00:00Z", enteredOnBehalf: true },
        { milestone: "TELEPORTED", recordedAt: "2026-12-11T09:30:00Z" },
      ],
    });
    const [picked, inTransit, departed, arrived, returned, unknown] = load.trackingMilestones ?? [];
    expect(picked).toMatchObject({
      milestone: "PICKED_UP",
      carrierReportedAt: "2026-12-02T02:00:00Z",
    });
    expect(inTransit?.reportedAt).toBe("2026-12-02T03:00:00Z");
    expect(departed).toMatchObject({ milestone: "DEPARTED", recordedByName: "Lê Văn Xế" });
    expect(arrived).toMatchObject({
      shipmentCode: "SO-1-S1",
      enteredOnBehalf: true,
      note: "App mất sóng",
    });
    expect(returned?.milestone).toBe("RETURNED");
    expect(unknown?.milestone).toBe("UNKNOWN");
    expect(load).toMatchObject({ completedByName: "Quản lý kho", completedOnBehalf: true });
  });

  it("BE #569 bỏ các trường tích hợp khỏi chuyến: không còn kiểu kết nối, đơn ở hãng, ngân sách", () => {
    const load = beLoadSchema.parse(ftlLoad());
    for (const key of ["carrierConnectionType", "carrierBooking", "freightBudget", "freightCheck"])
      expect(load).not.toHaveProperty(key);
  });

  it("cảnh báo bàn giao trong câu trả lời bắt đầu xếp: số tiền và đợt giao", () => {
    const load = beLoadSchema.parse(
      loadingFtl({
        handoverWarnings: [
          {
            orderId: "o1",
            orderNumber: "SO-2",
            reasonCode: "ORDER_BALANCE_NOT_PAID",
            amountDue: 15_000_000,
            deliveryBatchSeq: 2,
          },
        ],
      }),
    );
    expect(load.handoverWarnings?.[0]).toMatchObject({
      reasonCode: "ORDER_BALANCE_NOT_PAID",
      amountDue: 15_000_000,
      deliveryBatchSeq: 2,
    });
  });

  it("thùng cần dỡ: mã lý do huỷ có kiểm soát là tập đóng", () => {
    expect(
      pendingUnloadSchema.parse({ packageId: "p", labelCode: "PKG-1", reasonCode: "XE_HONG" })
        .reasonCode,
    ).toBe("XE_HONG");
    expect(() =>
      pendingUnloadSchema.parse({ packageId: "p", labelCode: "PKG-1", reasonCode: "LY_DO_LA" }),
    ).toThrow();
    expect(
      pendingUnloadSchema.parse({ packageId: "p", labelCode: "PKG-1" }).reasonCode,
    ).toBeUndefined();
  });

  it("dòng danh sách: mã kế hoạch + số xe + mã vận đơn; biên bản: kế hoạch, xe, loại xe", () => {
    const rows = beLoadPageSchema.parse(page([ftlRow({ waybillNo: "GHN-9" })]));
    expect(rows.items[0]).toMatchObject({
      loadPlanCode: "LP-2026-0001",
      vehicleSeq: 1,
      waybillNo: "GHN-9",
    });
    const manifest = beManifestSchema.parse(ftlManifest());
    expect(manifest).toMatchObject({
      loadPlanCode: "LP-2026-0001",
      vehicleSeq: 1,
      vehicleTypeCode: "TRUCK-1T25",
    });
  });
});

describe("handoverWarningSchema — đơn chưa được phép đi", () => {
  const base = { orderId: "o1", orderNumber: "SO-2", reasonCode: "ORDER_BALANCE_NOT_PAID" };

  it("amountDue đến dạng chuỗi (details.orders) hoặc số đều thành số", () => {
    expect(handoverWarningSchema.parse({ ...base, amountDue: "15000000.00" }).amountDue).toBe(
      15_000_000,
    );
    expect(handoverWarningSchema.parse({ ...base, amountDue: 20_000 }).amountDue).toBe(20_000);
    expect(handoverWarningSchema.parse(base).amountDue).toBeUndefined();
  });

  it("số tiền âm / không phải số, hoặc thiếu mã lý do bị từ chối", () => {
    expect(() => handoverWarningSchema.parse({ ...base, amountDue: "-1" })).toThrow();
    expect(() => handoverWarningSchema.parse({ ...base, amountDue: "abc" })).toThrow();
    const { reasonCode: _reasonCode, ...noReason } = base;
    expect(() => handoverWarningSchema.parse(noReason)).toThrow();
  });
});
