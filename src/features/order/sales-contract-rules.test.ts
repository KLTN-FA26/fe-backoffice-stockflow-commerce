import { describe, expect, it } from "vitest";

import { SALES_CONTRACT_PERMISSIONS, SALES_CONTRACT_STATUS_LABELS } from "@/constants";

import { contractDraft } from "./__fixtures__/contract";
import { contractFieldPath } from "./components/contract/useContractEditor";
import {
  contractFormSchema,
  toContractDraftBody,
  toContractForm,
  toInstallmentForm,
} from "./sales-contract-form";
import {
  contractFieldLabel,
  CONTRACT_TRANSITIONS,
  allowedContractActions,
  cartonGaps,
  contractPapers,
  isSignedFileTypeAllowed,
  passedBatches,
  passedBatchesText,
  planTotal,
  scheduleMissing,
  sendBlockers,
  sendBlockersText,
  signOutcomeText,
} from "./sales-contract-rules";
import { salesContractDtoSchema } from "./sales-contract-schemas";

const contract = salesContractDtoSchema.parse(contractDraft);
const LINE = contract.deliverySchedule[0]?.lines[0]?.orderLineId ?? "";
const sales = () => true;
const accountant = (code: string) => code === SALES_CONTRACT_PERMISSIONS.read;
const signerOnly = (code: string) => code === SALES_CONTRACT_PERMISSIONS.approve;

describe("CONTRACT_TRANSITIONS (docs 14 §5)", () => {
  it("SIGNED → COMPLETED / LIQUIDATED (WF-05 Q-6); COMPLETED / LIQUIDATED / CANCELLED / UNKNOWN là trạng thái cuối", () => {
    expect(CONTRACT_TRANSITIONS.SIGNED).toEqual(["COMPLETED", "LIQUIDATED"]);
    expect(CONTRACT_TRANSITIONS.COMPLETED).toEqual([]);
    expect(CONTRACT_TRANSITIONS.LIQUIDATED).toEqual([]);
    expect(CONTRACT_TRANSITIONS.CANCELLED).toEqual([]);
    expect(CONTRACT_TRANSITIONS.UNKNOWN).toEqual([]);
  });
});

describe("trạng thái hợp đồng mới / lạ (WF-05 F-3, BO-11)", () => {
  it("LIQUIDATED parse được, nhãn 'Thanh lý'; giá trị lạ → UNKNOWN thay vì làm hỏng thẻ hợp đồng", () => {
    expect(salesContractDtoSchema.parse({ ...contractDraft, status: "LIQUIDATED" }).status).toBe(
      "LIQUIDATED",
    );
    expect(SALES_CONTRACT_STATUS_LABELS.LIQUIDATED).toBe("Thanh lý");
    expect(salesContractDtoSchema.parse({ ...contractDraft, status: "ARCHIVED" }).status).toBe(
      "UNKNOWN",
    );
  });

  it("LIQUIDATED / UNKNOWN → không nút mutating, không 'lập hợp đồng mới'", () => {
    expect(allowedContractActions({ status: "LIQUIDATED" }, "Closed", sales)).toEqual([]);
    expect(allowedContractActions({ status: "UNKNOWN" }, "Draft", sales)).toEqual([]);
  });
});

describe("allowedContractActions — chờ Kế toán duyệt tín dụng (15 BR-11, BE PR #486)", () => {
  it("DRAFT + creditReview PENDING: bỏ Sửa / Gửi, có Rút đề nghị; Huỷ và xem PDF giữ", () => {
    expect(
      allowedContractActions({ status: "DRAFT", creditReview: "PENDING" }, "Draft", sales),
    ).toEqual(["withdraw-review", "cancel", "preview"]);
  });
  it("DRAFT + creditReview NONE như cũ", () => {
    expect(
      allowedContractActions({ status: "DRAFT", creditReview: "NONE" }, "Draft", sales),
    ).toEqual(["edit", "send", "cancel", "preview"]);
  });
});

describe("allowedContractActions — 3 vai", () => {
  it("Sale: chưa có hợp đồng + đơn Nháp → lập; DRAFT → sửa / gửi / huỷ; SENT → ký / huỷ", () => {
    expect(allowedContractActions(null, "Draft", sales)).toEqual(["create"]);
    expect(allowedContractActions(null, "Pending Payment", sales)).toEqual([]);
    expect(allowedContractActions({ status: "DRAFT" }, "Draft", sales)).toEqual([
      "edit",
      "send",
      "cancel",
      "preview",
    ]);
    expect(allowedContractActions({ status: "SENT" }, "Pending Contract", sales)).toEqual([
      "sign",
      "cancel",
    ]);
    expect(allowedContractActions({ status: "CANCELLED" }, "Draft", sales)).toEqual(["create"]);
  });
  it("Kế toán (chỉ READ) không có nút ghi; người chỉ có APPROVE chỉ ghi nhận đã ký", () => {
    expect(allowedContractActions({ status: "DRAFT" }, "Draft", accountant)).toEqual(["preview"]);
    expect(allowedContractActions({ status: "SENT" }, "Pending Contract", signerOnly)).toEqual([
      "sign",
    ]);
  });
  it("SIGNED / COMPLETED không có nút mutating", () => {
    expect(allowedContractActions({ status: "SIGNED" }, "Confirmed", sales)).toEqual([]);
    expect(allowedContractActions({ status: "COMPLETED" }, "Completed", sales)).toEqual([]);
  });
});

describe("TC-F04-02 — đối chiếu trước khi lưu", () => {
  const form = toContractForm(contract, [LINE]);
  it("Σ thùng theo dòng: 30 + 30 = 60 khớp; 25 + 30 thiếu 5", () => {
    expect(
      cartonGaps([{ lineId: LINE, sku: "X", cartons: 60 }], form.deliverySchedule)[0]?.diff,
    ).toBe(0);
    const changed = form.deliverySchedule.map((b, i) =>
      i === 0 ? { ...b, lines: [{ orderLineId: LINE, cartons: "25" }] } : b,
    );
    expect(cartonGaps([{ lineId: LINE, sku: "X", cartons: 60 }], changed)[0]?.diff).toBe(-5);
  });
  it("Σ đợt = tổng có thuế (30% quy ra tiền)", () => {
    expect(planTotal(form.paymentPlan, contract.totals.totalAmount)).toBe(
      contract.totals.totalAmount,
    );
  });
  it("fieldErrors BE → đúng ô form (dòng đếm theo dòng đã gửi; amount/percent → ô giá trị)", () => {
    // Kế hoạch 2 §B: một ô "Giao chậm nhất" (giữ `windowEnd`) cho cả hai đầu cửa sổ.
    expect(contractFieldPath("deliverySchedule[1].windowStart", form)).toBe(
      "deliverySchedule.1.windowEnd",
    );
    expect(contractFieldPath("deliverySchedule[1].windowEnd", form)).toBe(
      "deliverySchedule.1.windowEnd",
    );
    expect(contractFieldPath("sellerSigner.name", form)).toBe("sellerSignerName");
    expect(contractFieldPath("deliverySchedule[0].lines[0].cartons", form)).toBe(
      "deliverySchedule.0.lines.0.cartons",
    );
    expect(contractFieldPath("paymentPlan[2].amount", form)).toBe("paymentPlan.2.value");
    expect(contractFieldPath("paymentPlan", form)).toBe("paymentPlan.root");
  });
  it("body PUT: ON_SIGNING không gắn đợt giao, BEFORE_DELIVERY không có số ngày", () => {
    const body = toContractDraftBody(contractFormSchema.parse(form));
    expect(body.paymentPlan[0]).not.toHaveProperty("deliveryBatchSeq");
    expect(body.paymentPlan[1]).not.toHaveProperty("dueDays");
    expect(body.deliverySchedule).toHaveLength(2);
  });
});

describe("TC-F04-03 — kết quả sau khi ký (3 nhánh)", () => {
  it("PENDING_PAYMENT / CONFIRMED / ON_HOLD tín dụng", () => {
    expect(signOutcomeText({ status: "Pending Payment", holdReason: null })).toMatch(
      /chờ thanh toán đợt khi ký/,
    );
    expect(signOutcomeText({ status: "Confirmed", holdReason: null })).toBe(
      "Đã ký. Đơn đã xác nhận.",
    );
    expect(signOutcomeText({ status: "On Hold", holdReason: "CREDIT" })).toMatch(
      /chờ Kế toán duyệt tín dụng/,
    );
  });
});

describe("contractFieldLabel — fieldErrors của BE theo tên đợt (WF-02 audit mục 8)", () => {
  it.each([
    ["deliverySchedule", "Lịch giao"],
    ["paymentPlan", "Lịch thanh toán"],
    ["deliverySchedule[1].windowStart", "Đợt giao 2 · Từ ngày"],
    ["deliverySchedule[0].lines[1].cartons", "Đợt giao 1 · dòng 2 · Số thùng"],
    ["paymentPlan[2].amount", "Đợt thanh toán 3 · Số tiền"],
    ["paymentPlan[0].dueDays", "Đợt thanh toán 1 · Số ngày"],
    ["paymentPlan[0]", "Đợt thanh toán 1"],
    ["freeSampleRounds", "freeSampleRounds"],
  ])("%s → %s", (field, label) => {
    expect(contractFieldLabel(field)).toBe(label);
  });
});

describe("toInstallmentForm — tên đợt mặc định tiếng Anh của BE (WF-02 audit)", () => {
  it('"On signing" của kế hoạch mặc định → "Thanh toán khi ký"; tên Sale đặt giữ nguyên', () => {
    const entry = contract.paymentPlan[0]!;
    expect(toInstallmentForm({ ...entry, name: "On signing" }).name).toBe("Thanh toán khi ký");
    expect(toInstallmentForm(entry).name).toBe(entry.name);
  });
});

describe("WF-02 mục 10 — đợt giao đã qua so với hôm nay (giờ VN)", () => {
  const schedule = (windowEnd: string | null) => ({
    deliverySchedule: [{ ...contract.deliverySchedule[0]!, seq: 1, windowEnd }],
  });
  const TODAY = "2026-11-20"; // fixed fake date

  it("windowEnd hôm qua → đã qua; hôm nay / tương lai / null → không", () => {
    expect(passedBatches(schedule("2026-11-19"), TODAY)).toEqual([
      { seq: 1, windowEnd: "2026-11-19" },
    ]);
    expect(passedBatches(schedule("2026-11-20"), TODAY)).toEqual([]);
    expect(passedBatches(schedule("2026-11-21"), TODAY)).toEqual([]);
    expect(passedBatches(schedule(null), TODAY)).toEqual([]);
  });
  it("câu cảnh báo gộp nhiều đợt, không có đợt thì không có câu", () => {
    expect(passedBatchesText([{ seq: 1 }, { seq: 2 }])).toMatch(/^Đợt giao 1, 2 đã qua/);
    expect(passedBatchesText([])).toBeNull();
  });
});

describe("WF-02 mục 29 — loại file bản ký", () => {
  it.each([
    ["a.pdf", "application/pdf", true],
    ["a.jpg", "image/jpeg", true],
    ["a.png", "image/png", true],
    ["a.docx", "", true],
    ["a.xlsx", "", true],
    ["a.docx", "application/octet-stream", true],
    ["a.exe", "application/octet-stream", false],
    ["a.webp", "image/webp", false],
    ["a.webp", "", false],
    ["a.gif", "image/gif", false],
  ])("%s (%s) → %s", (name, type, ok) => {
    expect(isSignedFileTypeAllowed({ name, type })).toBe(ok);
  });
});

describe("WF-02 N10 — đợt ON_SIGNING để trống số ngày", () => {
  const withPlan = (milestone: string, dueDays: string) => {
    const values = toContractForm(contract, [LINE]);
    values.paymentPlan = [
      { ...values.paymentPlan[0]!, milestone: milestone as "ON_SIGNING", dueDays },
    ];
    return toContractDraftBody(contractFormSchema.parse(values)).paymentPlan[0];
  };
  it("ON_SIGNING trống → 3 ngày; có số thì giữ; 0 tự nhập giữ 0; AFTER_DELIVERY trống không gửi", () => {
    expect(withPlan("ON_SIGNING", "")).toHaveProperty("dueDays", 3);
    expect(withPlan("ON_SIGNING", "5")).toHaveProperty("dueDays", 5);
    expect(withPlan("ON_SIGNING", "0")).toHaveProperty("dueDays", 0);
    expect(withPlan("AFTER_DELIVERY", "")).not.toHaveProperty("dueDays");
  });
});

describe("contractPapers — phụ lục / biên bản thanh lý (BE feat/business-documents #1, #2)", () => {
  const moved = { appendixAvailable: true };
  it("chưa ký (nháp / đã gửi / đã huỷ) → không giấy tờ nào, kể cả khi cờ phụ lục lỡ true", () => {
    for (const status of ["DRAFT", "SENT", "CANCELLED", "UNKNOWN"] as const)
      expect(contractPapers({ status, ...moved }, "Completed")).toEqual({
        appendix: false,
        liquidation: false,
      });
  });

  it("đã ký, đơn đang thực hiện, BE báo có phụ lục → phụ lục, chưa thanh lý", () => {
    expect(contractPapers({ status: "SIGNED", ...moved }, "Shipped")).toEqual({
      appendix: true,
      liquidation: false,
    });
  });

  it("đã ký nhưng appendixAvailable=false (chưa dời lịch giao) → không có nút phụ lục", () => {
    expect(contractPapers({ status: "SIGNED", appendixAvailable: false }, "Shipped").appendix).toBe(
      false,
    );
  });

  it.each(["Completed", "Cancelled", "Closed", "Refunded", "Partially Refunded"] as const)(
    "đã ký, đơn %s (BE ContractPaperService.ended) → thanh lý được",
    (orderStatus) => {
      expect(
        contractPapers({ status: "SIGNED", appendixAvailable: false }, orderStatus).liquidation,
      ).toBe(true);
    },
  );

  it("hợp đồng Hoàn tất / Thanh lý → thanh lý được bất kể trạng thái đơn hiển thị", () => {
    expect(contractPapers({ status: "COMPLETED", ...moved }, "Delivered").liquidation).toBe(true);
    expect(contractPapers({ status: "LIQUIDATED", ...moved }, "Returned").liquidation).toBe(true);
  });
});

describe("S06-3 — gửi hợp đồng cần cửa sổ giao đủ và không ở quá khứ (docs 14 BR-23)", () => {
  const TODAY = "2026-11-26";
  const batch = (
    seq: number,
    windowStart: string | null,
    windowEnd: string | null = windowStart,
  ) => ({
    ...contract.deliverySchedule[0]!,
    seq,
    windowStart,
    windowEnd,
  });
  const of = (...batches: ReturnType<typeof batch>[]) => ({ deliverySchedule: batches });

  it("đợt chưa nhập cửa sổ → 'Còn thiếu'", () => {
    const blockers = sendBlockers(of(batch(1, null, null), batch(2, "2026-12-01")), TODAY);
    expect(blockers).toEqual({ missing: [1], past: [] });
    expect(sendBlockersText(blockers)).toBe("Còn thiếu: cửa sổ giao đợt 1.");
  });

  it("nhiều đợt thiếu gộp một câu", () => {
    expect(
      sendBlockersText(sendBlockers(of(batch(1, null, null), batch(2, null, null)), TODAY)),
    ).toBe("Còn thiếu: cửa sổ giao đợt 1, đợt 2.");
  });

  it("đợt bắt đầu trước hôm nay → 'Cần sửa'; bắt đầu đúng hôm nay thì được (BE: isBefore(today))", () => {
    const blockers = sendBlockers(of(batch(1, "2026-11-25"), batch(2, TODAY)), TODAY);
    expect(blockers).toEqual({ missing: [], past: [1] });
    expect(sendBlockersText(blockers)).toMatch(/^Cần sửa: cửa sổ giao đợt 1 bắt đầu trước hôm nay/);
  });

  it("đủ cửa sổ, không ở quá khứ → không có gì chặn", () => {
    const blockers = sendBlockers(of(batch(1, TODAY), batch(2, "2026-12-10")), TODAY);
    expect(sendBlockersText(blockers)).toBeNull();
  });
});

describe("scheduleMissing — Lịch giao theo các ô đang sửa", () => {
  const lines = [{ lineId: "L1", sku: "SKU-1", cartons: 10 }];
  const batch = (day: string, cartons: string) => ({
    windowStart: day,
    windowEnd: day,
    lines: [{ orderLineId: "L1", cartons }],
  });

  it("đủ ngày, có thùng, Σ đúng → 0", () => {
    expect(
      scheduleMissing(lines, [batch("2027-01-10", "4"), batch("2027-01-20", "6")], "2027-01-01"),
    ).toBe(0);
  });

  it("đợt mới chưa ngày + 0 thùng → 2; ngày đã qua → 1; Σ lệch → thêm 1 mỗi dòng", () => {
    expect(scheduleMissing(lines, [batch("2027-01-10", "10"), batch("", "0")], "2027-01-01")).toBe(
      2,
    );
    expect(scheduleMissing(lines, [batch("2026-12-01", "10")], "2027-01-01")).toBe(1);
    expect(scheduleMissing(lines, [batch("2027-01-10", "9")], "2027-01-01")).toBe(1);
  });
});
