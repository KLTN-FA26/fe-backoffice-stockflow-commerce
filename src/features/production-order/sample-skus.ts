/**
 * Mẫu in duyệt theo từng SKU (D137; kltn-docs 17 §4.3 bước 9, BR-24; 13 BR-13) — hàm thuần, khớp BE
 * `SampleRounds#open` / `#addMedia`: vòng 1 gồm mọi SKU của đơn, vòng sau đúng các SKU khách gửi trả ở vòng trước, thêm tệp
 * chỉ cho SKU của vòng đang chờ mà khách chưa trả lời. Mỗi tệp gắn đúng một SKU; đơn một SKU thì gắn sẵn.
 */

import { SAMPLE_SKU_LABELS } from "@/constants";

import { latestRound } from "./sample-lifecycle";

import type { SampleLineState } from "@/constants";
import type {
  SampleLine,
  SampleMedia,
  SampleRound,
  SampleRoundSku,
  SampleRounds,
} from "./sample-schemas";

const L = SAMPLE_SKU_LABELS;

/** Một SKU tệp có thể gắn vào. `id` = dòng Đơn sản xuất (`productionOrderLineId`). */
export interface SkuOption {
  id: string;
  sku: string;
  name?: string | null;
}

export type SampleUploadMode = "first" | "reprint" | "add";

export const skuOptionLabel = (option: SkuOption) =>
  option.name ? `${option.sku} · ${option.name}` : option.sku;

const fromSku = (sku: SampleRoundSku): SkuOption => ({
  id: sku.productionOrderLineId,
  sku: sku.sku,
  name: sku.name,
});
const fromLine = (line: SampleLine): SkuOption => ({
  id: line.productionOrderLineId,
  sku: line.sku,
  name: line.name,
});
const withState = (lines: readonly SampleLine[], state: SampleLineState) =>
  lines.filter((line) => line.state === state).map(fromLine);

/** SKU được gắn cho tệp của lần tải này. BE cũ (không có `lines` / `skus`) → rỗng: gửi như trước, không gắn SKU. */
export function uploadableSkus(
  view: Pick<SampleRounds, "lines" | "rounds">,
  mode: SampleUploadMode,
  roundId?: string,
): SkuOption[] {
  if (mode === "first") return view.lines.map(fromLine);
  if (mode === "reprint") {
    const latest = latestRound(view.rounds);
    const sentBack = (latest?.skus ?? []).filter((sku) => sku.answer === "REPRINT_REQUESTED");
    return sentBack.length ? sentBack.map(fromSku) : withState(view.lines, "REPRINT_REQUESTED");
  }
  const round = view.rounds.find((r) => r.id === roundId);
  const waiting = (round?.skus ?? []).filter((sku) => !sku.answer);
  return waiting.length ? waiting.map(fromSku) : withState(view.lines, "PENDING");
}

/**
 * `productionOrderLineIds` gửi BE, cùng thứ tự với tệp. Không có lựa chọn → `[]` (BE cũ); một lựa chọn → gắn sẵn; nhiều
 * → tệp nào chưa chọn SKU hoặc chọn SKU không còn hợp lệ thì `null` (chưa gửi được).
 */
export function lineIdsForFiles(
  files: readonly File[],
  chosen: ReadonlyMap<File, string>,
  options: readonly SkuOption[],
): string[] | null {
  if (options.length === 0) return [];
  const only = options.length === 1 ? options[0] : undefined;
  if (only) return files.map(() => only.id);
  const valid = new Set(options.map((option) => option.id));
  const ids = files.map((file) => chosen.get(file));
  return ids.every((id): id is string => id !== undefined && valid.has(id)) ? ids : null;
}

export interface RoundMediaGroups {
  /** Ảnh của vòng cũ, trước khi duyệt theo SKU — hiện một lần, nhãn "Ảnh chung". */
  common: SampleMedia[];
  skus: { sku: SampleRoundSku; media: SampleMedia[] }[];
}

/** Ảnh của vòng theo SKU. BE gửi ảnh chung trong từng SKU; ở đây tách riêng để không lặp lại dưới mỗi SKU. */
export function roundMediaGroups(round: SampleRound): RoundMediaGroups {
  return {
    common: round.media.filter((media) => !media.productionOrderLineId),
    skus: round.skus.map((sku) => ({
      sku,
      media: sku.media.filter((media) => media.productionOrderLineId === sku.productionOrderLineId),
    })),
  };
}

export type AnswerTone = "positive" | "warning" | "info" | "muted";

/** Câu trả lời của khách cho một SKU → nhãn + tông chấm. */
export function skuAnswer(answer: SampleRoundSku["answer"]): { label: string; tone: AnswerTone } {
  if (answer === "APPROVED") return { label: L.answerApproved, tone: "positive" };
  if (answer === "REPRINT_REQUESTED") return { label: L.answerReprint, tone: "warning" };
  if (!answer) return { label: L.answerWaiting, tone: "info" };
  return { label: answer, tone: "muted" };
}

export const LINE_STATE_TONE: Readonly<Record<SampleLine["state"], AnswerTone>> = {
  APPROVED: "positive",
  PENDING: "info",
  REPRINT_REQUESTED: "warning",
  NOT_SHOWN: "muted",
  UNKNOWN: "muted",
};

/**
 * Vòng đang chờ khách gồm mọi SKU của đơn: vòng đó đã ghi "Chờ khách duyệt" và liệt kê đủ SKU, nên tóm tắt không nhắc lại.
 * Vòng in lại chỉ gồm vài SKU thì tóm tắt vẫn cần, để biết SKU nào đã duyệt ở vòng trước.
 */
export function waitingRoundCoversAll(view: Pick<SampleRounds, "lines" | "rounds">): boolean {
  const latest = latestRound(view.rounds);
  if (!latest || latest.result || view.lines.length === 0) return false;
  const inRound = new Set(latest.skus.map((sku) => sku.productionOrderLineId));
  return view.lines.every((line) => inRound.has(line.productionOrderLineId));
}

/**
 * Việc tiếp theo của đơn, đọc từ trạng thái mẫu từng SKU (`lines`). `null` khi không có `lines` (BE cũ), hoặc khi đang chờ
 * khách — vòng đang chờ đã ghi điều đó.
 */
export function sampleNextStep(view: Pick<SampleRounds, "lines" | "rounds">): string | null {
  const count = (state: SampleLineState) =>
    view.lines.filter((line) => line.state === state).length;
  if (view.lines.length === 0) return null;
  if (count("APPROVED") === view.lines.length) return L.nextDone;
  if (count("PENDING") > 0) return null;
  if (count("REPRINT_REQUESTED") > 0)
    return L.nextReprint((latestRound(view.rounds)?.roundNo ?? 0) + 1, count("REPRINT_REQUESTED"));
  return count("NOT_SHOWN") > 0 ? L.nextFirst(count("NOT_SHOWN")) : null;
}
