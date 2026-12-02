/**
 * Khối trợ lý gắn vào màn có sẵn (kế hoạch v2 FE-B). Màn cũ không import feature này: chỗ ghép
 * `components/backoffice/*With*.tsx` (và `page.tsx` của dashboard, sơ đồ kho) đưa khối vào khe tuỳ chọn của màn. Mỗi khối
 * tự gate cờ `ASSISTANT_UI` + mã quyền: cờ tắt hoặc thiếu quyền → `null`, không lệnh mạng.
 */
export { CartonWhereToLook } from "./CartonWhereToLook";
export { ChatAssistantTools } from "./chat/ChatAssistantTools";
export type { ChatAssistantToolsProps } from "./chat/ChatAssistantTools";
export { MatchSuggestionsPanel } from "./MatchSuggestionsPanel";
export type { MatchPick } from "./MatchSuggestionsPanel";
export { NextStepsPanel } from "./NextStepsPanel";
export { PriceReviewPanel } from "./PriceReviewPanel";
export { AssistantShiftSummary } from "./work-queue/AssistantShiftSummary";
export { AssistantWorkQueue } from "./work-queue/AssistantWorkQueue";
