/**
 * WF-05 giao lại (chốt 2026-12-02): đơn giao thất bại ON_HOLD tới khi Sale quyết định; hàng hoàn về đúng khu xuất hàng
 * ban đầu của từng thùng, cất lên kệ là tuỳ chọn. Nhãn của khu "Đơn hàng đang tạm giữ" + panel LPN trên màn lập chuyến,
 * và của màn thực hiện cất hàng (sơ đồ kho + danh sách LPN chọn ô kệ).
 */

import type { HELD_CARTON_STATES } from "./putaway";

type HeldCartonState = (typeof HELD_CARTON_STATES)[number];

export const PUTAWAY_HELD_ORDER_LABELS = {
  title: "Đơn hàng đang tạm giữ (ON_HOLD)",
  description:
    "Đơn giao thất bại đang chờ Sale quyết định. Hàng hoàn nằm ở khu xuất hàng đã xuất — cất lên kệ là tuỳ chọn, đơn vẫn tạm giữ.",
  columns: {
    order: "Mã đơn",
    status: "Trạng thái",
    eligible: "LPN đủ điều kiện",
    location: "Khu xuất hàng",
    actions: "Thao tác",
  },
  viewLpns: "Xem LPN",
  viewLpnsOf: (order: string) => `Xem LPN của đơn ${order}`,
  empty: "Không có đơn tạm giữ nào có thùng chờ cất ở kho này.",
  loadFailed: "Không tải được danh sách đơn tạm giữ.",
  retry: "Thử lại",
  drawer: {
    eligibleCount: (count: number) => `${count.toLocaleString("vi-VN")} LPN đủ điều kiện`,
    scanned: (scanned: number, total: number) => `Đã quét: ${scanned}/${total}`,
    lpn: "Mã LPN",
    location: "Vị trí hiện tại",
    state: "Trạng thái quét",
    scan: "Quét",
    scanOf: (lpn: string) => `Quét ${lpn} vào chuyến`,
    scanAll: "Quét tất cả",
    scanningAll: (done: number, total: number) => `Đang quét ${done}/${total}…`,
    states: {
      ELIGIBLE: "Chưa quét",
      ON_THIS_TRIP: "Đã quét vào chuyến",
      ON_ANOTHER_TRIP: "Thuộc chuyến khác",
    } satisfies Record<HeldCartonState, string>,
    empty: "Đơn không còn LPN nào chờ cất ở kho này.",
    allScanned: "Đã quét hết LPN đủ điều kiện của đơn.",
    gone: "Đơn không còn trong danh sách tạm giữ (đã quét hết, hoặc Sale đã quyết định).",
    resultOk: (count: number) => `Đã quét ${count} LPN vào chuyến.`,
    resultFailed: (count: number) => `${count} LPN không quét được — xem lý do trên từng dòng.`,
  },
} as const;

/** Trạng thái một dòng LPN trên màn thực hiện cất hàng (server + thao tác đang chạy). */
export const PUTAWAY_ROW_STATES = {
  WAITING: "Chờ cất",
  PROCESSING: "Đang xử lý",
  PLACED: "Đã cất",
  FAILED: "Lỗi",
  RETURNED: "Trả về hàng chờ",
} as const;

export const PUTAWAY_EXECUTE_LABELS = {
  pageTitle: "Thực hiện cất hàng",
  mapTitle: "Sơ đồ kho",
  listTitle: "Danh sách LPN cần cất",
  listDescription:
    "Mỗi thùng đã được gợi ý một ô kệ còn đủ chỗ (đã trừ chỗ giữ cho các thùng khác). Đổi ô kệ trong danh sách nếu cần.",
  columns: {
    lpn: "Mã LPN",
    item: "SKU · lô",
    status: "Trạng thái",
    bin: "Ô kệ đích",
    remaining: "Sức chứa còn lại",
    action: "Hành động",
  },
  binLabel: (lpn: string) => `Ô kệ đích cho ${lpn}`,
  binPlaceholder: "Chọn ô kệ",
  binSearch: "Tìm ô kệ",
  binEmpty: "Không có ô kệ phù hợp",
  noBin: "Không có ô kệ hợp lệ còn đủ chỗ cho thùng này.",
  overflow: "khu OVERFLOW (không ô kệ nào nhận)",
  // Đơn vị thể tích theo BE (m³, docs 06 BR-01)
  volume: (value: string) => `${value} m³`,
  optionLabel: (code: string, free: string) => `${code} · còn ${free} m³`,
  remainingOf: (free: string, carton: string) => `còn ${free} m³ · thùng ${carton} m³`,
  unknown: "—",
  putAway: "Cất hàng",
  putAwayOf: (lpn: string) => `Cất thùng ${lpn}`,
  retry: "Thử lại",
  putAll: "Cất toàn bộ",
  puttingAll: (done: number, total: number) => `Đang cất ${done}/${total}…`,
  progress: (placed: number, total: number) => `Đã cất ${placed}/${total}`,
  resultOk: (count: number) => `Đã cất ${count} thùng.`,
  resultFailed: (count: number) =>
    `${count} thùng chưa cất được — sửa ô kệ hoặc bấm "Cất toàn bộ" để thử lại các thùng còn lại.`,
  placed: (lpn: string, bin: string) => `Đã cất ${lpn} vào ${bin}`,
  loadOptionsFailed: "Không tải được danh sách ô kệ — thử tải lại.",
  orderStaysOnHold: "Cất hàng không đổi trạng thái đơn: đơn tạm giữ vẫn chờ Sale quyết định.",
  allDone: "Đã cất hết thùng của chuyến.",
} as const;
