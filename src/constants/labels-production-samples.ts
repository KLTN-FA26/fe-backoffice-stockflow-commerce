/**
 * Nhãn mẫu in duyệt theo từng SKU (D137) và màn "Việc mẫu in" của Điều phối sản xuất. Viết cho người bận: mỗi dòng nói
 * việc tiếp theo, không bắt người dùng hiểu trạng thái nội bộ.
 */

import { FINAL_ROUND_LABELS as F } from "./labels-final-round";
import { SAMPLE_QUEUE } from "./production-samples";

import type { SampleLineState, SampleQueueTab } from "./production-samples";

/** Một SKU đang ở đâu với mẫu in — chip trên tóm tắt của đơn. */
export const SAMPLE_LINE_STATE_LABELS = {
  APPROVED: "Đã duyệt",
  PENDING: "Chờ khách",
  REPRINT_REQUESTED: "Cần in lại",
  NOT_SHOWN: "Chưa gửi mẫu",
} as const satisfies Record<SampleLineState, string>;

export const SAMPLE_SKU_LABELS = {
  skuField: (fileName: string) => `SKU trong tệp ${fileName}`,
  skuPlaceholder: "Chọn SKU",
  skuOptions: "SKU của đơn",
  fixedSku: (sku: string) => `SKU: ${sku}`,
  assignAll: "Gán tất cả tệp cho SKU",
  assignAllPlaceholder: "Chọn SKU…",
  missingSku: "Chưa chọn SKU cho mọi tệp.",
  reprintOnly: (skus: string) => `SKU khách yêu cầu in lại: ${skus}`,
  addOnly: (skus: string) => `SKU đang chờ khách: ${skus}`,
  noSkuToUpload: "Không còn SKU nào nhận thêm ảnh ở vòng này.",
  commonMedia: "Ảnh chung",
  commonHint: "Áp cho cả vòng.",
  answerApproved: "Đã duyệt",
  answerReprint: "Yêu cầu in lại",
  answerWaiting: "Chờ khách",
  skuMedia: (sku: string) => `Ảnh / video SKU ${sku}`,
  noSkuMedia: "Chưa có ảnh / video của SKU này.",
  customerNote: "Khách ghi chú",
  summaryTitle: "Mẫu theo SKU",
  approvedIn: (round: number) => `duyệt ở vòng ${round}`,
  cartons: (n: number) => `${n} thùng`,
  nextFirst: (n: number) => `Tiếp theo: tải mẫu vòng 1 cho ${n} SKU.`,
  nextReprint: (round: number, n: number) =>
    `Tiếp theo: tải mẫu vòng ${round} cho ${n} SKU cần in lại.`,
  nextDone: "Khách đã duyệt mẫu mọi SKU.",
} as const;

const TAB_HINTS = {
  ALL: null,
  NEEDS_MEDIA: F.mediaHint,
  NEEDS_ROUND: "Tải ảnh mẫu vòng 1 để khách duyệt",
  AWAITING_CUSTOMER: `Chờ quá ${SAMPLE_QUEUE.longWaitDays} ngày: nhờ Sale nhắc khách`,
  REPRINT_REQUESTED: "Tải mẫu mới cho SKU khách yêu cầu in lại",
} as const satisfies Record<SampleQueueTab, string | null>;

export const SAMPLE_QUEUE_LABELS = {
  pageTitle: "Việc mẫu in",
  tabsLabel: "Ngăn việc mẫu in",
  tabs: {
    ALL: "Tất cả",
    NEEDS_MEDIA: F.needsMedia,
    NEEDS_ROUND: "Cần tải mẫu",
    AWAITING_CUSTOMER: "Chờ khách duyệt",
    REPRINT_REQUESTED: "Cần in lại",
  } as const satisfies Record<SampleQueueTab, string>,
  tabHints: TAB_HINTS,
  columns: {
    code: "Đơn sản xuất",
    order: "Đơn bán",
    customer: "Khách hàng",
    workshop: "Xưởng",
    needBy: "Ngày cần hàng",
    round: "Vòng",
    skus: "SKU",
    state: "Việc cần làm",
    waiting: "Đang chờ",
    actions: "Thao tác",
  },
  daysWaiting: (n: number) => (n <= 0 ? "Hôm nay" : `${n} ngày`),
  longWait: (n: number) => `Chờ ${n} ngày — nhắc khách`,
  roundNo: (n: number) => `Vòng ${n}`,
  noRound: "Chưa có",
  skuCount: (n: number) => `${n} SKU`,
  openFirst: "Tải mẫu vòng 1",
  openNext: (n: number) => `Tải mẫu vòng ${n}`,
  rowAction: (label: string, code: string) => `${label} — ${code}`,
  allOption: "Tất cả",
  customerFilter: "Khách hàng",
  noun: "đơn sản xuất",
  emptyTitle: {
    ALL: "Không có việc mẫu in nào đang mở",
    NEEDS_MEDIA: F.mediaEmpty,
    NEEDS_ROUND: "Không có đơn chờ tải mẫu",
    AWAITING_CUSTOMER: "Không có vòng nào đang chờ khách",
    REPRINT_REQUESTED: "Không có SKU nào cần in lại",
  } as const satisfies Record<SampleQueueTab, string>,
  emptyDescription: "Việc mới tự hiện khi xưởng nhận đơn hoặc khách trả lời.",
  loadingRounds: "Đang tải vòng mẫu…",
} as const;
