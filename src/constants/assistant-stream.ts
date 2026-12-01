/**
 * Stream câu trả lời của trợ lý (kế hoạch v2 §1b "Chữ hiện dần", FE-6): route BFF riêng `ASSISTANT_STREAM` và bộ đọc
 * phía trình duyệt. Contract BE: `AssistantController.askStreaming` — event `tool` `{tool, outcome}`, `answer` (cùng
 * body với lệnh hỏi thường), `error` `{errorCode, message}`; từ chối trước khi stream bắt đầu là JSON thường.
 *
 * File riêng (không thêm vào `assistant.ts`) để không đụng các phần khác của PR FE-A.
 */

/** Header của stream, dùng ở cả BFF lẫn trình duyệt. */
export const ASSISTANT_STREAM_HTTP = {
  eventStreamType: "text/event-stream",
  /** BFF trả cho trình duyệt. `no-transform`: lớp nén (Next `compress`, proxy) không được gom stream lại. */
  responseContentType: "text/event-stream; charset=utf-8",
  responseCacheControl: "no-cache, no-transform",
  /**
   * Gửi lên BE: stream khi thành công, JSON khi BE từ chối trước khi stream bắt đầu (400/404/409/429/503) — nhận cả
   * hai để lỗi không thành 406.
   */
  upstreamAccept: "text/event-stream, application/json",
  /** nginx trước Next (nếu có) phải chuyển từng event ngay, như BE `AssistantStreams` đặt ở phía nó. */
  accelBuffering: "no",
} as const;

export const ASSISTANT_STREAM_LIMITS = {
  /**
   * Body câu hỏi `{ "text": … }`: tối đa 4000 ký tự (`ASSISTANT_LIMITS.questionMax`, BE AskRequest). Ký tự điều
   * khiển viết thoát thành `\uXXXX` (6 byte) → 4000 × 6 + phần khung JSON < 32 KiB. Lớn hơn thì không phải câu hỏi.
   */
  requestBodyBytes: 32 * 1024,
  /**
   * Phần chưa thành event (chưa gặp dòng trống) BFF giữ tối đa 4 MiB ký tự. Câu trả lời kèm bảng dữ liệu nằm trọn
   * trong một event `answer`; quá mức này thì cắt stream thay vì giữ bộ nhớ không giới hạn.
   */
  pendingEventChars: 4 * 1024 * 1024,
} as const;

/** Mã lỗi phía trình duyệt khi stream hỏng mà không có event `error` (không phải mã của BE). */
export const ASSISTANT_STREAM_CLIENT_CODES = {
  network: "NETWORK_ERROR",
  incomplete: "ASSISTANT_STREAM_INCOMPLETE",
} as const;

/**
 * Mã BFF gửi trong event `error` khi tự cắt stream vì một event vượt `pendingEventChars` (4 MiB). Tách khỏi
 * `UNSAFE_UPSTREAM_RESPONSE` (lộ token): câu trả lời quá lớn không phải sự cố bảo mật, khung chat được quay về lệnh hỏi
 * thường (không giới hạn này); còn lộ token thì không hỏi lại.
 */
export const ASSISTANT_STREAM_BFF_CODES = {
  tooLarge: "ASSISTANT_STREAM_TOO_LARGE",
} as const;

/**
 * HTTP status gán cho `ApiError` dựng từ event `error`, bằng đúng status mà lệnh hỏi thường trả cho cùng mã (BE
 * `AssistantController.ask`), để màn xử lý hai đường như nhau. Mã khác (lỗi BFF, INTERNAL_ERROR) → 502.
 */
export const ASSISTANT_STREAM_ERROR_STATUS: Readonly<Record<string, number>> = {
  ASSISTANT_BUSY: 409,
  ASSISTANT_DAILY_LIMIT: 429,
  ASSISTANT_QUOTA_EXHAUSTED: 429,
  ASSISTANT_UNAVAILABLE: 503,
  ASSISTANT_MISCONFIGURED: 503,
  ASSISTANT_DISABLED: 503,
};
export const ASSISTANT_STREAM_DEFAULT_ERROR_STATUS = 502;
