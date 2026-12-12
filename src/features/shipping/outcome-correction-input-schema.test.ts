import { describe, expect, it } from "vitest";

import {
  DELIVERY_RECORD_FIELD_MESSAGES as MSG,
  OUTCOME_CORRECTION_FIELD_MESSAGES as F,
} from "@/constants";

import { outcomeCorrectionInputSchema } from "./outcome-correction-input-schema";
import { correctionResults } from "./outcome-correction-selectors";

import type { OutcomeCorrectionRules } from "./outcome-correction-input-schema";
import type { OutcomeCorrectionFormInput } from "./types";

const CARTONS = ["p1", "p2", "p3"];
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

const rules = (patch: Partial<OutcomeCorrectionRules> = {}): OutcomeCorrectionRules => ({
  cartonIds: CARTONS,
  labelOf: (id) => `PKG-${id}`,
  coveredPackageIds: [],
  currentStatus: "DELIVERED",
  currentCartons: [],
  results: correctionResults(patch.currentStatus ?? "DELIVERED"),
  ...patch,
});
const base: OutcomeCorrectionFormInput = {
  result: "DELIVERED_WITH_EXCEPTIONS",
  podUploadIds: ["ev-1"],
  reservation: "",
  failureNote: "",
  evidenceUploadIds: [],
  cartons: [received("p1"), received("p2"), missing("p3")],
  incidents: [],
  reason: "Khách xác nhận thiếu thùng 3",
};
const messages = (input: OutcomeCorrectionFormInput, r = rules({ coveredPackageIds: ["p3"] })) => {
  const parsed = outcomeCorrectionInputSchema(r).safeParse(input);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
};

describe("outcomeCorrectionInputSchema — lý do, file, chiều sửa (docs 09 §4.3 bước 10, §5.1)", () => {
  it("lý do sửa bắt buộc ≤ 500; 1–5 file chứng cứ", () => {
    expect(messages({ ...base, reason: "   " })).toContain(F.reasonRequired);
    expect(messages({ ...base, reason: "x".repeat(501) })).toContain(MSG.tooLong);
    expect(messages({ ...base, podUploadIds: [] })).toContain(MSG.podRequired);
    expect(messages({ ...base, podUploadIds: ["1", "2", "3", "4", "5", "6"] })).toContain(
      MSG.podRequired,
    );
    expect(messages(base)).toEqual([]);
  });

  it("chỉ các chiều 09 §5.1: đã giao không sửa thành đã giao; giao thất bại không sửa thành giao thất bại", () => {
    expect(messages({ ...base, result: "DELIVERED", cartons: [] })).toContain(F.resultNotAllowed);
    const failed = rules({ currentStatus: "DELIVERY_FAILED" });
    expect(
      messages(
        { ...base, result: "FAILED", failureReason: "CUSTOMER_ABSENT", evidenceUploadIds: ["e"] },
        failed,
      ),
    ).toContain(F.resultNotAllowed);
  });

  it("thân gửi BE: outcome, file là POD khi có thùng nhận, thùng (lý do + ảnh chỉ với thùng từ chối), sự cố", () => {
    const body = outcomeCorrectionInputSchema(rules()).parse({
      ...base,
      reservation: " Thùng 3 không có trên xe ",
      cartons: [received("p1"), refused("p2", "WRONG_ITEM"), missing("p3")],
      incidents: [{ type: "LOST", cause: "Rơi dọc đường", packageIds: ["p3"], photoUploadIds: [] }],
    });
    expect(body).toEqual({
      outcome: "DELIVERED_WITH_EXCEPTIONS",
      reason: "Khách xác nhận thiếu thùng 3",
      evidenceUploadIds: ["ev-1"],
      reservation: "Thùng 3 không có trên xe",
      failureReason: undefined,
      failureNote: undefined,
      cartons: [
        { packageId: "p1", outcome: "RECEIVED", note: undefined },
        { ...refused("p2", "WRONG_ITEM"), note: undefined },
        { packageId: "p3", outcome: "MISSING", note: undefined },
      ],
      incidents: [{ type: "LOST", cause: "Rơi dọc đường", packageIds: ["p3"], photoUploadIds: [] }],
    });
  });

  it("sửa thành giao thất bại: outcome DELIVERY_FAILED, file là ảnh thất bại, lý do thất bại bắt buộc, không thùng", () => {
    const input: OutcomeCorrectionFormInput = {
      ...base,
      result: "FAILED",
      failureReason: "CUSTOMER_ABSENT",
      evidenceUploadIds: ["fail-1"],
      podUploadIds: [],
    };
    expect(messages({ ...input, failureReason: undefined })).toContain(MSG.reasonRequired);
    expect(outcomeCorrectionInputSchema(rules()).parse(input)).toMatchObject({
      outcome: "DELIVERY_FAILED",
      evidenceUploadIds: ["fail-1"],
      failureReason: "CUSTOMER_ABSENT",
      reservation: undefined,
      cartons: undefined,
      incidents: undefined,
    });
  });
});

describe("outcomeCorrectionInputSchema — từng thùng, sự cố (BR-52, BR-53; luật chung với nhập thay)", () => {
  it("dùng lại luật P5: đủ thùng, có ngoại lệ phải có thùng nhận và thùng từ chối / thiếu", () => {
    expect(messages({ ...base, cartons: [received("p1"), missing("p3")] })).toContain(
      MSG.cartonsIncomplete,
    );
    expect(
      messages({ ...base, cartons: [received("p1"), received("p2"), received("p3")] }),
    ).toContain(MSG.exceptionShape);
  });

  it("thùng thiếu chưa có sự cố → bắt sự cố (nêu mã thùng)", () => {
    expect(messages(base, rules())).toContain(MSG.incidentRequired("PKG-p3"));
  });

  it("thùng đã 'Từ chối' kèm ảnh trong kết quả hiện hành: giữ 'Từ chối' không bắt chụp lại; thùng mới từ chối vẫn bắt ảnh", () => {
    const input = {
      ...base,
      cartons: [received("p1"), refused("p2", "WRONG_ITEM", []), refused("p3", "WRONG_ITEM", [])],
    };
    expect(messages(input, rules({ photosOnFile: ["p2"] }))).toEqual([MSG.refusalPhotoRequired]);
  });

  it("có ngoại lệ → có ngoại lệ với bộ thùng y hệt: chặn (BE 400 NOTHING_CHANGED)", () => {
    const current = [
      { packageId: "p1", outcome: "RECEIVED" },
      { packageId: "p2", outcome: "RECEIVED" },
      { packageId: "p3", outcome: "MISSING" },
    ];
    const dwe = rules({
      currentStatus: "DELIVERED_WITH_EXCEPTIONS",
      currentCartons: current,
      coveredPackageIds: ["p3"],
    });
    expect(messages(base, dwe)).toContain(F.nothingChanged);
    expect(
      messages(
        { ...base, cartons: [received("p1"), missing("p2"), missing("p3")] },
        {
          ...dwe,
          coveredPackageIds: ["p2", "p3"],
        },
      ),
    ).toEqual([]);
  });
});
