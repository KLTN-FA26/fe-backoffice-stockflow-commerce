/** Chữ của "Báo cáo chat" (`chat-supervision:READ`, BE `ChatReports`): một dòng mỗi Sale, hội thoại mở trong kỳ. */
export const CHAT_REPORT_LABELS = {
  pageTitle: "Báo cáo chat",
  noRead: "Bạn chưa có quyền xem báo cáo chat.",
  columns: {
    agent: "Sale",
    conversations: "Hội thoại",
    answered: "Đã trả lời",
    firstResponse: "Phản hồi đầu (phút)",
    overdue: "Trễ phản hồi đầu",
    resolved: "Đã giải quyết",
    resolution: "Giải quyết (giờ)",
    csatAverage: "Số sao trung bình",
    csatCount: "Lượt đánh giá",
  },
  total: "Tất cả",
  /** BE đếm cả hội thoại chưa có Sale vào dòng tổng, không vào dòng của ai. */
  unassigned: (count: string) => `Gồm ${count} hội thoại chưa có Sale`,
  caption:
    "Tính theo hội thoại mở trong kỳ. Phản hồi đầu đếm trong giờ làm việc, giải quyết đếm theo giờ thực.",
  emptyTitle: "Chưa có số liệu",
  emptyDescription: "Không có hội thoại nào được giao cho Sale trong kỳ này.",
  ratings: "Phân bố đánh giá",
  star: (star: number) => `${star} sao`,
  /** Ít đánh giá thì một câu là đủ, chưa cần biểu đồ. */
  fewRatings: (count: number, parts: string) => `Khách đã chấm ${count} lượt: ${parts}.`,
  ratingPart: (star: number, count: number) => `${star} sao (${count})`,
  retry: "Thử lại",
} as const;
