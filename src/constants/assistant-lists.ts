/**
 * Cột của hai trang danh sách trợ lý (kế hoạch v2 §4 FE-2, FE-3). Key cột dùng chung cho `DataTable`, lọc trên header và
 * ẩn hiện cột (`usePageConfig`, khoá `ASSISTANT_STORAGE_KEYS`).
 */

/** "Cần thu" (contract §2.2): thứ tự cột như kế hoạch FE-2. */
export const COLLECTION_COLUMNS = {
  CONTRACT: "contract",
  ORDER: "order",
  CUSTOMER: "customer",
  SALESPERSON: "salesperson",
  INSTALLMENT: "installment",
  AMOUNT_DUE: "amountDue",
  DUE_DATE: "dueDate",
  DAYS_OVERDUE: "daysOverdue",
  PRIORITY: "priority",
  WHY: "why",
} as const;

/** "Cần đôn đốc" (contract §3.3): thứ tự cột như kế hoạch FE-3. */
export const FOLLOW_UP_COLUMNS = {
  CODE: "code",
  WAREHOUSE: "warehouse",
  REASON: "reason",
  EXPECTED: "expectedCompletion",
  NEEDED_BY: "neededBy",
  DAYS_LATE: "daysLate",
  CARTONS: "cartons",
  AFFECTS: "affects",
} as const;

export type CollectionColumn = (typeof COLLECTION_COLUMNS)[keyof typeof COLLECTION_COLUMNS];
export type FollowUpColumn = (typeof FOLLOW_UP_COLUMNS)[keyof typeof FOLLOW_UP_COLUMNS];
