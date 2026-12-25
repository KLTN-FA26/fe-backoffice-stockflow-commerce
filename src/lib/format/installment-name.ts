/** "Thanh toán đợt 2" keeps its first words: without them it would read "2 — Đợt 2". */
const PAYMENT_PREFIX = /^thanh toán\s+(?!đợt\b)(?=\S)/iu;

/**
 * An installment's name as a list of payments shows it: "Thanh toán trước khi ký" reads "Trước khi ký". Every name starts
 * with the same two words, so in a narrow column only they were left. The contract and the customer's own plan keep the
 * full name.
 */
export function shortInstallmentName(name: string): string {
  const trimmed = name.trim();
  const rest = trimmed.replace(PAYMENT_PREFIX, "");
  if (rest === trimmed) return name;
  return rest.charAt(0).toLocaleUpperCase("vi") + rest.slice(1);
}
