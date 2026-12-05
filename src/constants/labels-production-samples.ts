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
  missingSku: "Mỗi tệp cần chọn SKU mà nó chụp.",
  reprintOnly: (skus: string) => `Vòng này chỉ gồm SKU khách yêu cầu in lại: ${skus}.`,
  addOnly: (skus: string) => `Chỉ thêm được cho SKU còn chờ khách trả lời: ${skus}.`,
  noSkuToUpload: "Không còn SKU nào nhận thêm ảnh ở vòng này.",
  commonMedia: "Ảnh chung",
  commonHint: "Tải lên trước khi khách duyệt theo từng SKU — áp cho cả vòng.",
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
  nextReprint: (round: number, n: number) => `Tiếp theo: mở vòng ${round} cho ${n} SKU cần in lại.`,
  nextWaiting: (n: number) => `Đang chờ khách trả lời ${n} SKU.`,
  nextDone: "Khách đã duyệt mẫu mọi SKU — có thể bắt đầu sản xuất hàng loạt.",
} as const;

const TAB_HINTS = {
  ALL: "Mọi việc mẫu in đang mở. Cột Việc cần làm cho biết đơn đang ở ngăn nào.",
  NEEDS_MEDIA: F.mediaHint,
  NEEDS_ROUND: "Đơn vị sản xuất đã nhận đơn — tải ảnh mẫu vòng 1 để khách duyệt.",
  AWAITING_CUSTOMER: `Khách chưa trả lời. Chờ quá ${SAMPLE_QUEUE.longWaitDays} ngày được tô vàng — nhờ Sale nhắc khách.`,
  REPRINT_REQUESTED: "Khách yêu cầu in lại một số SKU — mở vòng mới chỉ với các SKU đó.",
} as const satisfies Record<SampleQueueTab, string>;

export const SAMPLE_QUEUE_LABELS = {
  pageTitle: "Việc mẫu in",
  tabsLabel: "Ngăn việc mẫu in",
  tabs: {
    ALL: "Tất cả",
    NEEDS_MEDIA: F.needsMedia,
    NEEDS_ROUND: "Cần mở vòng",
    AWAITING_CUSTOMER: "Chờ khách duyệt",
    REPRINT_REQUESTED: "Cần in lại",
  } as const satisfies Record<SampleQueueTab, string>,
  tabHints: TAB_HINTS,
  columns: {
    code: "Đơn sản xuất",
    order: "Đơn bán",
    customer: "Khách hàng",
    producer: "Đơn vị sản xuất",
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
  openFirst: "Mở vòng 1",
  openNext: (n: number) => `Mở vòng ${n}`,
  rowAction: (label: string, code: string) => `${label} — ${code}`,
  producerFilter: "Đơn vị sản xuất",
  allOption: "Tất cả",
  customerFilter: "Khách hàng",
  optionSearch: "Tìm…",
  optionEmpty: "Không có lựa chọn",
  noun: "đơn sản xuất",
  emptyTitle: {
    ALL: "Không có việc mẫu in nào đang mở",
    NEEDS_MEDIA: F.mediaEmpty,
    NEEDS_ROUND: "Không có đơn chờ mở vòng 1",
    AWAITING_CUSTOMER: "Không có vòng nào đang chờ khách",
    REPRINT_REQUESTED: "Không có SKU nào cần in lại",
  } as const satisfies Record<SampleQueueTab, string>,
  emptyDescription:
    "Hết việc ở ngăn này. Việc mới tự hiện khi đơn vị sản xuất nhận đơn hoặc khách trả lời.",
  emptyDescriptionAll: "Việc mới tự hiện khi đơn vị sản xuất nhận đơn hoặc khách trả lời.",
  loadingRounds: "Đang tải vòng mẫu…",
} as const;
