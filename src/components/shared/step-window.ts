/** Từ bao nhiêu bước thì thanh bước gập lại cho vừa một hàng. */
const FOLD_ABOVE = 6;
const WINDOW = 4;

/**
 * Khoảng bước hiện khi thanh gập: bước vừa xong, bước đang làm và hai bước tới (đã xong hết → bốn bước cuối). `keep`: bước
 * phải thấy dù nằm ngoài khoảng đó (có chữ cảnh báo, hoặc cũng đang làm). `null` = đủ chỗ, hiện hết.
 */
export function stepWindow(
  count: number,
  current: number,
  keep: readonly number[] = [],
): { from: number; to: number } | null {
  if (count <= FOLD_ABOVE) return null;
  const start = Math.min(Math.max(current - 1, 0), count - WINDOW);
  const from = Math.min(start, ...keep);
  const to = Math.max(start + WINDOW, ...keep.map((index) => index + 1));
  return to - from >= count ? null : { from, to };
}
