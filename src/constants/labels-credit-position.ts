/** Credit limit and what is owed against it, in one column of a list of customers (audit bo-29). */
export const CREDIT_POSITION_LABELS = {
  column: "Hạn mức / dư nợ",
  noCredit: "Không bán trả sau",
  exposure: "Dư nợ",
  overdue: "Quá hạn",
} as const;
