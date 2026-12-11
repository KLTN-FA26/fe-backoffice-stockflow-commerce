import { describe, expect, it } from "vitest";

import { DELIVERY_RECORD_FIELD_MESSAGES as MSG } from "@/constants";

import { deliveryRecordInputSchema } from "./delivery-record-input-schema";
import { loadIncidentInputSchema } from "./incident-input-schema";

import type { DeliveryRecordFormInput } from "./types";

const CARTONS = ["p1", "p2", "p3"];
const schema = (covered: string[] = []) =>
  deliveryRecordInputSchema({
    cartonIds: CARTONS,
    labelOf: (id) => `PKG-${id}`,
    coveredPackageIds: covered,
  });

const base: DeliveryRecordFormInput = {
  result: "DELIVERED",
  podUploadIds: ["pod-1"],
  reservation: "",
  failureNote: "",
  evidenceUploadIds: [],
  cartons: [],
  incidents: [],
  onBehalfNote: "Điện thoại tài xế hỏng",
};
const received = (packageId: string) => ({
  packageId,
  outcome: "RECEIVED" as const,
  photoUploadIds: [],
  note: "",
});
const refused = (packageId: string, refusalReason?: "WET" | "WRONG_ITEM", photos = ["ph"]) => ({
  packageId,
  outcome: "REFUSED" as const,
  refusalReason,
  photoUploadIds: photos,
  note: "",
});
const missing = (packageId: string) => ({ ...received(packageId), outcome: "MISSING" as const });
const messages = (input: DeliveryRecordFormInput, covered?: string[]) => {
  const parsed = schema(covered).safeParse(input);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
};

describe("deliveryRecordInputSchema — đã giao (BR-28, BR-50, GT-16)", () => {
  it("POD 1–5 file và lý do nhập thay bắt buộc; thân gửi chỉ phần của đã giao", () => {
    expect(messages({ ...base, podUploadIds: [] })).toContain(MSG.podRequired);
    expect(messages({ ...base, podUploadIds: ["1", "2", "3", "4", "5", "6"] })).toContain(
      MSG.podRequired,
    );
    expect(messages({ ...base, onBehalfNote: "  " })).toContain(MSG.onBehalfNoteRequired);
    expect(
      schema().parse({ ...base, reservation: " Móp 1 thùng ", cartons: [received("p1")] }),
    ).toEqual({
      result: "DELIVERED",
      onBehalfNote: "Điện thoại tài xế hỏng",
      podUploadIds: ["pod-1"],
      reservation: "Móp 1 thùng",
      cartons: undefined,
      incidents: undefined,
    });
  });

  it("chưa chọn kết quả → lỗi", () => {
    expect(
      messages({ ...base, result: undefined } as unknown as DeliveryRecordFormInput),
    ).toContain(MSG.resultRequired);
  });
});

describe("deliveryRecordInputSchema — đã giao, có ngoại lệ (BR-52, BR-53)", () => {
  const exceptions = { ...base, result: "DELIVERED_WITH_EXCEPTIONS" as const };

  it("phải đủ mọi thùng của lô, mỗi thùng một lần", () => {
    expect(messages({ ...exceptions, cartons: [received("p1"), missing("p2")] })).toContain(
      MSG.cartonsIncomplete,
    );
    expect(
      messages({ ...exceptions, cartons: [received("p1"), received("p1"), missing("p3")] }),
    ).toContain(MSG.cartonsIncomplete);
  });

  it("cần ≥ 1 thùng nhận và ≥ 1 thùng từ chối / thiếu", () => {
    expect(messages({ ...exceptions, cartons: CARTONS.map(received) })).toContain(
      MSG.exceptionShape,
    );
    const allMissing = CARTONS.map(missing);
    expect(messages({ ...exceptions, cartons: allMissing }, CARTONS)).toContain(MSG.exceptionShape);
  });

  it("thùng từ chối bắt buộc lý do theo tiêu chí và ≥ 1 ảnh", () => {
    const issues = messages({
      ...exceptions,
      cartons: [received("p1"), refused("p2", undefined), refused("p3", "WRONG_ITEM", [])],
    });
    expect(issues).toContain(MSG.refusalReasonRequired);
    expect(issues).toContain(MSG.refusalPhotoRequired);
  });

  it("thùng thiếu / từ chối do hư cần sự cố; sai hàng không cần; sự cố chưa huỷ đã có thì đủ", () => {
    const cartons = [received("p1"), missing("p2"), refused("p3", "WET")];
    expect(messages({ ...exceptions, cartons })).toContain(MSG.incidentRequired("PKG-p2, PKG-p3"));
    expect(messages({ ...exceptions, cartons }, ["p2", "p3"])).toEqual([]);
    const wrongItem = [received("p1"), received("p2"), refused("p3", "WRONG_ITEM")];
    expect(messages({ ...exceptions, cartons: wrongItem })).toEqual([]);
    const incident = {
      type: "LOST" as const,
      cause: "Rơi",
      packageIds: ["p2"],
      photoUploadIds: [],
    };
    expect(messages({ ...exceptions, cartons, incidents: [incident] })).toContain(
      MSG.incidentRequired("PKG-p3"),
    );
  });

  it("sự cố cần loại, nguyên nhân, ≥ 1 thùng; thân gửi bỏ ảnh / lý do của thùng nhận", () => {
    const cartons = [received("p1"), missing("p2"), received("p3")];
    const bad = { type: "LOST" as const, cause: " ", packageIds: [], photoUploadIds: [] };
    const issues = messages({ ...exceptions, cartons, incidents: [bad] });
    expect(issues).toContain(MSG.incidentCauseRequired);
    expect(issues).toContain(MSG.incidentCartonsRequired);
    const incident = {
      type: "LOST" as const,
      cause: "Rơi",
      packageIds: ["p2"],
      photoUploadIds: [],
    };
    const body = schema().parse({ ...exceptions, cartons, incidents: [incident] });
    expect(body.cartons).toEqual([
      { packageId: "p1", outcome: "RECEIVED", note: undefined },
      { packageId: "p2", outcome: "MISSING", note: undefined },
      { packageId: "p3", outcome: "RECEIVED", note: undefined },
    ]);
    expect(body.incidents).toEqual([incident]);
  });
});

describe("deliveryRecordInputSchema — giao thất bại (§4.3 bước 3, 4)", () => {
  const failed = {
    ...base,
    result: "FAILED" as const,
    podUploadIds: [],
    evidenceUploadIds: ["ev"],
  };

  it("bắt buộc lý do, 1–5 ảnh; 'Lý do khác' cần ghi chú; không gửi POD / bảo lưu", () => {
    expect(messages(failed)).toContain(MSG.reasonRequired);
    expect(messages({ ...failed, failureReason: "OTHER" })).toContain(MSG.noteRequiredForOther);
    expect(
      messages({ ...failed, failureReason: "VEHICLE_ISSUE", evidenceUploadIds: [] }),
    ).toContain(MSG.evidenceRequired);
    expect(schema().parse({ ...failed, failureReason: "VEHICLE_ISSUE", reservation: "x" })).toEqual(
      {
        result: "FAILED",
        onBehalfNote: "Điện thoại tài xế hỏng",
        failureReason: "VEHICLE_ISSUE",
        failureNote: undefined,
        evidenceUploadIds: ["ev"],
        cartons: undefined,
        incidents: undefined,
      },
    );
  });

  it("lý do cũ (LOST / DAMAGED / LATE) không chọn được", () => {
    const retired = { ...failed, failureReason: "LOST" } as unknown as DeliveryRecordFormInput;
    expect(schema().safeParse(retired).success).toBe(false);
  });

  it("khách từ chối cả lô (REFUSED): đủ thùng, mọi thùng Từ chối kèm lý do + ảnh", () => {
    const refusedFailed = { ...failed, failureReason: "REFUSED" as const };
    expect(messages(refusedFailed)).toContain(MSG.cartonsIncomplete);
    expect(
      messages({
        ...refusedFailed,
        cartons: [refused("p1", "WRONG_ITEM"), received("p2"), refused("p3", "WRONG_ITEM")],
      }),
    ).toContain(MSG.refusedAll);
    const all = CARTONS.map((id) => refused(id, "WRONG_ITEM"));
    expect(schema().parse({ ...refusedFailed, cartons: all }).cartons).toHaveLength(3);
  });
});

describe("loadIncidentInputSchema — sự cố rời trên chuyến (BR-53)", () => {
  const owners = new Map([
    ["a1", "S-A"],
    ["a2", "S-A"],
    ["b1", "S-B"],
  ]);
  const shipmentOf = (id: string) => owners.get(id);
  const draft = { type: "DAMAGED" as const, cause: "Ướt", packageIds: ["a1"], photoUploadIds: [] };

  it("gửi shipmentId khi mọi thùng cùng một lô, không thì bỏ", () => {
    const schemaFor = loadIncidentInputSchema(shipmentOf);
    expect(schemaFor.parse({ ...draft, packageIds: ["a1", "a2"] }).shipmentId).toBe("S-A");
    expect(schemaFor.parse({ ...draft, packageIds: ["a1", "b1"] }).shipmentId).toBeUndefined();
    expect(schemaFor.safeParse({ ...draft, packageIds: [] }).success).toBe(false);
  });
});
