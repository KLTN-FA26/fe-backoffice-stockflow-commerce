import { describe, expect, it } from "vitest";

import { SAMPLE_QUEUE_LABELS, SAMPLE_SKU_LABELS } from "@/constants";

import {
  SKU_LINES,
  reprintRequestedRounds,
  sampleRound,
  sampleRounds,
  skuLine,
  skuMedia,
} from "../__fixtures__/sample-rounds";
import { sampleRoundsDto } from "../sample-schemas";
import { isLongWait, sampleQueueAction } from "../sample-queue-selectors";
import { sampleQueueItemDto } from "../sample-queue-schemas";
import {
  lineIdsForFiles,
  roundMediaGroups,
  sampleNextStep,
  uploadableSkus,
  waitingRoundCoversAll,
} from "../sample-skus";

const K = SAMPLE_SKU_LABELS;
const Q = SAMPLE_QUEUE_LABELS;
const file = (name: string) => new File(["x"], name, { type: "image/jpeg" });
const ids = (options: { id: string }[]) => options.map((option) => option.id);

describe("uploadableSkus — SKU được gắn cho tệp (BE SampleRounds#open / #addMedia)", () => {
  const first = sampleRounds({
    rounds: [],
    lines: [skuLine(0, "NOT_SHOWN"), skuLine(1, "NOT_SHOWN")],
  });

  it("vòng 1: mọi SKU của đơn; vòng in lại: chỉ SKU khách gửi trả", () => {
    expect(ids(uploadableSkus(first, "first"))).toEqual(["line-1", "line-2"]);
    expect(ids(uploadableSkus(reprintRequestedRounds(), "reprint"))).toEqual(["line-2"]);
  });

  it("thêm tệp: SKU của vòng đang chờ mà khách chưa trả lời", () => {
    const view = sampleRounds({
      rounds: [
        sampleRound({
          skus: [
            { ...SKU_LINES[0], answer: "APPROVED", media: [] },
            { ...SKU_LINES[1], media: [] },
          ],
        }),
      ],
    });
    expect(ids(uploadableSkus(view, "add", "round-1"))).toEqual(["line-2"]);
  });

  it("BE cũ (không lines / skus) → không gắn SKU", () => {
    expect(uploadableSkus(sampleRounds(), "first")).toEqual([]);
    expect(uploadableSkus(sampleRounds(), "add", "round-1")).toEqual([]);
  });
});

describe("lineIdsForFiles", () => {
  const two = [
    { id: "line-1", sku: "A" },
    { id: "line-2", sku: "B" },
  ];
  it("không lựa chọn → []; một SKU → gắn sẵn; nhiều → đủ mới gửi được", () => {
    const a = file("a"),
      b = file("b");
    expect(lineIdsForFiles([a], new Map(), [])).toEqual([]);
    expect(lineIdsForFiles([a, b], new Map(), [two[0]!])).toEqual(["line-1", "line-1"]);
    expect(lineIdsForFiles([a, b], new Map([[a, "line-2"]]), two)).toBeNull();
    expect(
      lineIdsForFiles(
        [a, b],
        new Map([
          [a, "line-2"],
          [b, "line-9"],
        ]),
        two,
      ),
    ).toBeNull();
    expect(
      lineIdsForFiles(
        [a, b],
        new Map([
          [a, "line-2"],
          [b, "line-1"],
        ]),
        two,
      ),
    ).toEqual(["line-2", "line-1"]);
  });
});

describe("roundMediaGroups + sampleNextStep", () => {
  it("ảnh chung cũ tách riêng một lần, không lặp dưới từng SKU", () => {
    const [round] = reprintRequestedRounds().rounds;
    const groups = roundMediaGroups(round!);
    expect(groups.common.map((m) => m.id)).toEqual(["media-common"]);
    expect(groups.skus.map((g) => g.media.map((m) => m.id))).toEqual([
      ["media-tee"],
      ["media-cup"],
    ]);
  });

  it.each([
    [[skuLine(0, "NOT_SHOWN"), skuLine(1, "NOT_SHOWN")], K.nextFirst(2)],
    [[skuLine(0, "APPROVED", 1), skuLine(1, "REPRINT_REQUESTED")], K.nextReprint(2, 1)],
    [[skuLine(0, "APPROVED", 1), skuLine(1, "APPROVED", 2)], K.nextDone],
  ])("%j → câu việc tiếp theo", (lines, text) => {
    expect(sampleNextStep({ lines, rounds: [sampleRound()] })).toBe(text);
  });

  it("đang chờ khách → không có câu việc tiếp theo: vòng đang chờ đã ghi", () => {
    const lines = [skuLine(0, "APPROVED", 1), skuLine(1, "PENDING")];
    expect(sampleNextStep({ lines, rounds: [sampleRound()] })).toBeNull();
  });

  it("vòng đang chờ gồm mọi SKU → tóm tắt thừa; chỉ vài SKU hoặc đã trả lời → vẫn cần tóm tắt", () => {
    const lines = [skuLine(0, "PENDING"), skuLine(1, "PENDING")];
    const skus = SKU_LINES.map((line) => ({ ...line, media: [] }));
    const covers = (round: Parameters<typeof sampleRound>[0]) =>
      waitingRoundCoversAll({ lines, rounds: [sampleRound(round)] });
    expect(covers({ skus })).toBe(true);
    expect(covers({ skus: skus.slice(1) })).toBe(false);
    expect(covers({ skus, result: "APPROVED" })).toBe(false);
    expect(waitingRoundCoversAll({ lines, rounds: [] })).toBe(false);
    expect(waitingRoundCoversAll(sampleRounds())).toBe(false);
  });

  it("BE cũ không có lines → không nói gì; trạng thái lạ của BE mới không làm hỏng parse", () => {
    expect(sampleNextStep(sampleRounds())).toBeNull();
    const parsed = sampleRoundsDto.parse({
      ...sampleRounds(),
      rounds: [{ ...sampleRound(), media: [skuMedia("m", null)] }],
      lines: [{ ...SKU_LINES[0], state: "ARCHIVED" }],
    });
    expect(parsed.lines[0]?.state).toBe("UNKNOWN");
    expect(parsed.rounds[0]?.skus).toEqual([]);
  });
});

describe("hàng chờ Việc mẫu in", () => {
  const item = (overrides: Record<string, unknown>) =>
    sampleQueueItemDto.parse({
      productionOrderId: "po-1",
      code: "PRD-1",
      status: "SAMPLE_PENDING",
      state: "AWAITING_CUSTOMER",
      salesOrderId: "so-1",
      needByDate: "2026-12-20",
      skuCount: 2,
      ...overrides,
    });

  it("thao tác của dòng: mở vòng 1 / mở vòng N+1; chờ khách thì không", () => {
    expect(sampleQueueAction(item({ state: "NEEDS_ROUND" }))).toEqual({
      mode: "first",
      label: Q.openFirst,
    });
    expect(sampleQueueAction(item({ state: "REPRINT_REQUESTED", roundNo: 2 }))).toEqual({
      mode: "reprint",
      label: Q.openNext(3),
    });
    expect(sampleQueueAction(item({}))).toBeNull();
  });

  it("chờ khách quá 2 ngày mới tô; ngăn lạ của BE không làm hỏng parse", () => {
    expect(isLongWait(item({ daysWaiting: 2 }))).toBe(false);
    expect(isLongWait(item({ daysWaiting: 3 }))).toBe(true);
    expect(isLongWait(item({ state: "NEEDS_ROUND", daysWaiting: 9 }))).toBe(false);
    expect(item({ state: "ON_ICE" }).state).toBe("UNKNOWN");
  });
});
