/** What a customer's payment schedule lets them pay after delivery: one wording for the queue, the home page and the approval. */
export const AFTER_DELIVERY_LABELS = {
  terms: (share: string, days: string) => `Trả sau giao ${share}, ${days}`,
  days: (min: number, max: number) => {
    if (max === 0) return "hạn ngay ngày giao";
    return min === max ? `hạn ${max} ngày` : `hạn ${min} đến ${max} ngày`;
  },
} as const;
