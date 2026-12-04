/**
 * Shipping — đổi giá trị ô ngày giờ (`DateTimePicker`, `yyyy-MM-ddTHH:mm`, giờ Việt Nam UTC+7 — docs: múi giờ
 * Asia/Ho_Chi_Minh) sang Instant ISO UTC của BE. Dùng cho thời điểm giao (`deliveredAt`) và thời điểm bên vận chuyển báo mốc hành
 * trình (`reportedAt`). Pure — không gọi mạng.
 */

const LOCAL_SHAPE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Rỗng / sai dạng / ngày không có thật → `undefined`. */
export function localInstant(local: string | undefined): string | undefined {
  if (!local || !LOCAL_SHAPE.test(local)) return undefined;
  const at = new Date(`${local}:00+07:00`);
  return Number.isNaN(at.getTime()) ? undefined : at.toISOString();
}
