/**
 * Nút chuyển nhanh trên chi tiết đơn tới đúng màn kho / vận chuyển của bước đang làm (WF-04 UX-Q3): nhiệm vụ lấy hàng,
 * trạm kiểm thùng, lô giao, kế hoạch xếp xe, chuyến xe. Chỉ hiện nút khi đích đã tồn tại và người xem có quyền mở.
 */
export const ORDER_FLOW_LABELS = {
  groupAria: "Đi tới việc kho của đơn",
  openPickTask: (code: string) => `Mở nhiệm vụ lấy hàng ${code}`,
  openCartonCheck: "Mở trạm kiểm thùng",
  openCartonCheckOf: (code: string) => `Mở trạm kiểm thùng ${code}`,
  openShipment: (code: string) => `Mở lô giao ${code}`,
  planLoad: "Lập kế hoạch xếp xe",
  planLoadOf: (code: string) => `Lập kế hoạch xếp xe cho ${code}`,
  openLoadPlan: (code: string) => `Mở kế hoạch xếp xe ${code}`,
  openLoad: (code: string) => `Mở chuyến xe ${code}`,
  /** Nút split trên thẻ từng đợt giao (tab "Giao hàng"): nhãn ngắn, đợt đã nói rõ ở thẻ. */
  batchLoad: (code: string) => `Chuyến xe ${code}`,
  batchShipment: (code: string) => `Lô giao ${code}`,
  batchPlan: (code: string) => `Kế hoạch ${code}`,
  batchMenuAria: (seq: number) => `Liên kết khác của đợt ${seq}`,
  /** Nút chính sau khi xong một bước (WEB-BACK-0303): quay về đơn để làm bước kế tiếp; chưa có số đơn → nhãn chung. */
  backToOrder: (orderNumber?: string | null) =>
    orderNumber ? `Về đơn ${orderNumber}` : "Về đơn hàng",
  backToOrdersAria: "Về đơn hàng để làm bước tiếp theo",
} as const;
