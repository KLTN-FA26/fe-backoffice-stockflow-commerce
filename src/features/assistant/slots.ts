/**
 * Entry riêng của các khối trợ lý gắn vào màn có sẵn (kế hoạch v2 FE-B). Tách khỏi `index.ts` (public API của FE-0) để
 * PR FE-A và FE-B không cùng sửa một file. Page và chỗ ghép `components/backoffice/*With*.tsx` import từ đây.
 */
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
