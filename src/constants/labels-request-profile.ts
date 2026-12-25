export const REQUEST_PROFILE_LABELS = {
  sentAt: "Khách gửi",
  designs: "Thiết kế trong yêu cầu",
  title: "Hồ sơ yêu cầu báo giá",
  progress: "Tiến độ yêu cầu",
  steps: ["Khách gửi yêu cầu", "Duyệt đủ thiết kế", "Lập báo giá"],
  /** Sales confirmed it for pricing; the BE closes the customer's request at that moment. */
  confirmedAt: "Chốt lúc",
  closedAt: "Đóng lúc",
  pricingRequest: "Yêu cầu xin giá",
  quote: "Báo giá",
} as const;
