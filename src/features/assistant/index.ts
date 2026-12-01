/**
 * Public API của feature `assistant` (trợ lý AI, BE module `com.stockflow.assistant`).
 *
 * Không có `lifecycle.ts`: trợ lý không có vòng đời — chỉ đọc và viết nháp, không chứng từ nào đổi trạng thái qua nó
 * (contract §0.1, ADR-0015). Giống các feature chỉ đọc `dashboard`, `warehouse-floor`.
 *
 * Tên thư mục `assistant` (kế hoạch v2 Q11): trợ lý không có module docs ở Phụ lục B.
 * Không import feature khác, và feature khác không import feature này: ghép ở `components/backoffice/*With*.tsx`.
 */
export { AssistantChip } from "./components/AssistantChip";
export { AssistantLink } from "./components/AssistantLink";
export { DraftDialog } from "./components/DraftDialog";
export type { DraftDialogProps } from "./components/DraftDialog";
export { useAssistantGate } from "./gate";
export { assistantKeys } from "./queries";
export {
  assistantErrorMessage,
  isAssistantOff,
  isForbidden,
  labelOf,
  safeAdminHref,
  severityTone,
} from "./selectors";
export type * from "./types";
// Khối gắn vào màn có sẵn (kế hoạch v2 FE-B) — chỗ ghép `components/backoffice/*With*.tsx` và page dùng
export {
  AssistantShiftSummary,
  AssistantWorkQueue,
  CartonWhereToLook,
  ChatAssistantTools,
  MatchSuggestionsPanel,
  NextStepsPanel,
  PriceReviewPanel,
} from "./components/slots";
export type { ChatAssistantToolsProps, MatchPick } from "./components/slots";
