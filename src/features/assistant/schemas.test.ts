/** Test contract + schema: fixture theo response BE parse được; enum lạ không làm vỡ parse; giới hạn nhập của BE. */
import { describe, expect, it } from "vitest";

import {
  answerFixture,
  capabilitiesFixture,
  cartonFixture,
  chatSummaryFixture,
  collectionsFixture,
  conversationPageFixture,
  draftFixture,
  errorExplanationFixture,
  followUpsFixture,
  markedAnswerPageFixture,
  matchSuggestionsFixture,
  nextStepsFixture,
  priceReviewFixture,
  todayFixture,
  transcriptFixture,
  usageFixture,
  workQueueFixture,
} from "./__fixtures__/contract";
import {
  chatSummaryDto,
  draftDto,
  errorExplanationDto,
  nextStepsDto,
  replyDraftInput,
  workQueueDto,
} from "./schemas";
import { markedAnswerPageDto, usageDto, usageParams } from "./schemas-admin";
import {
  answerDto,
  askInput,
  capabilitiesDto,
  conversationPageDto,
  feedbackInput,
  todayDto,
  transcriptDto,
} from "./schemas-chat";
import { collectionsDto, matchSuggestionsDto, priceReviewDto } from "./schemas-money";
import { cartonInvestigationDto, followUpsDto } from "./schemas-operations";

describe("contract: fixture BE parse được", () => {
  it.each([
    ["work-queue", workQueueDto, workQueueFixture],
    ["next-steps", nextStepsDto, nextStepsFixture],
    ["collections", collectionsDto, collectionsFixture],
    ["match-suggestions", matchSuggestionsDto, matchSuggestionsFixture],
    ["price-review", priceReviewDto, priceReviewFixture],
    ["carton", cartonInvestigationDto, cartonFixture],
    ["follow-ups", followUpsDto, followUpsFixture],
    ["draft", draftDto, draftFixture],
    ["chat-summary", chatSummaryDto, chatSummaryFixture],
    ["error-explanation", errorExplanationDto, errorExplanationFixture],
    ["answer", answerDto, answerFixture],
    ["transcript", transcriptDto, transcriptFixture],
    ["conversations", conversationPageDto, conversationPageFixture],
    ["capabilities", capabilitiesDto, capabilitiesFixture],
    ["today", todayDto, todayFixture],
    ["marked-answers", markedAnswerPageDto, markedAnswerPageFixture],
    ["usage", usageDto, usageFixture],
  ] as const)("%s", (_name, schema, fixture) => {
    expect(schema.safeParse(fixture).success).toBe(true);
  });

  it("section failed: count vắng → null, không có dòng", () => {
    const failed = workQueueDto.parse(workQueueFixture).sections.find((s) => s.failed);
    expect(failed?.count ?? null).toBeNull();
    expect(failed?.items).toEqual([]);
  });

  it("blockers[].code nhận mã BE chưa khai trong enum DTO (AWAITING_RELEASE)", () => {
    const parsed = nextStepsDto.parse(nextStepsFixture);
    expect(parsed.blockers.map((b) => b.code)).toContain("AWAITING_RELEASE");
  });
});

describe("schema: enum lạ không làm vỡ màn", () => {
  it("severity lạ → null", () => {
    const parsed = workQueueDto.parse({
      ...workQueueFixture,
      sections: [{ ...workQueueFixture.sections[1], severity: "URGENT" }],
    });
    expect(parsed.sections[0]?.severity).toBeNull();
  });

  it("waitingOn, notChecked lạ → null", () => {
    const parsed = nextStepsDto.parse({
      ...nextStepsFixture,
      blockers: [{ ...nextStepsFixture.blockers[0], waitingOn: "LAWYER" }],
      notChecked: ["SOMETHING_NEW"],
    });
    expect(parsed.blockers[0]?.waitingOn).toBeNull();
    expect(parsed.notChecked).toEqual([null]);
  });

  it("lý do khớp, ưu tiên, cờ giá, lý do đôn đốc, chỗ tìm thùng lạ → null", () => {
    const s = matchSuggestionsFixture.suggestions[0];
    expect(
      matchSuggestionsDto.parse({
        ...matchSuggestionsFixture,
        suggestions: [{ ...s, reasons: ["NEW"] }],
      }).suggestions[0]?.reasons,
    ).toEqual([null]);
    const c = collectionsFixture.items[0];
    expect(
      collectionsDto.parse({ ...collectionsFixture, items: [{ ...c, priority: "URGENT" }] })
        .items[0]?.priority,
    ).toBeNull();
    expect(priceReviewDto.parse({ ...priceReviewFixture, flags: ["X"] }).flags).toEqual([null]);
    const f = followUpsFixture.items[0];
    expect(
      followUpsDto.parse({ ...followUpsFixture, items: [{ ...f, reason: "X" }] }).items[0]?.reason,
    ).toBeNull();
    const w = cartonFixture.whereToLook[0];
    expect(
      cartonInvestigationDto.parse({ ...cartonFixture, whereToLook: [{ ...w, why: "X" }] })
        .whereToLook[0]?.why,
    ).toBeNull();
  });

  it("customerId vắng (trước BE-1) vẫn parse", () => {
    const { customerId: _omit, ...rest } = matchSuggestionsFixture.suggestions[0];
    const parsed = matchSuggestionsDto.parse({ ...matchSuggestionsFixture, suggestions: [rest] });
    expect(parsed.suggestions[0]?.customerId ?? null).toBeNull();
  });
});

describe("input theo giới hạn BE", () => {
  it("câu hỏi 1–4000 ký tự, không chỉ khoảng trắng", () => {
    expect(askInput.safeParse({ text: "   " }).success).toBe(false);
    expect(askInput.safeParse({ text: "a".repeat(4001) }).success).toBe(false);
    expect(askInput.safeParse({ text: "Còn bao nhiêu?" }).success).toBe(true);
  });

  it("hướng dẫn soạn trả lời ≤ 300, góp ý ≤ 500", () => {
    expect(replyDraftInput.safeParse({ instruction: "a".repeat(301) }).success).toBe(false);
    expect(feedbackInput.safeParse({ verdict: "DOWN", reason: "a".repeat(501) }).success).toBe(
      false,
    );
    expect(feedbackInput.safeParse({ verdict: "UP" }).success).toBe(true);
  });

  it("thống kê: tối đa 92 ngày, from ≤ to", () => {
    expect(usageParams.safeParse({ from: "2026-09-01", to: "2026-12-01" }).success).toBe(true);
    expect(usageParams.safeParse({ from: "2026-08-31", to: "2026-12-01" }).success).toBe(false);
    expect(usageParams.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success).toBe(false);
  });
});
