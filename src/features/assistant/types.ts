import type { z } from "zod";
import type {
  blockerDto,
  chatSummaryDto,
  draftDto,
  draftSourceDto,
  errorExplanationDto,
  nextStepsDto,
  replyDraftDto,
  replyDraftInput,
  workQueueDto,
  workQueueItemDto,
  workQueueSectionDto,
} from "./schemas";
import type {
  markedAnswerDto,
  markedAnswerPageDto,
  markedAnswerParams,
  usageDto,
  usageParams,
} from "./schemas-admin";
import type {
  answerDto,
  answerTableDto,
  askInput,
  capabilitiesDto,
  conversationDto,
  conversationPageDto,
  feedbackInput,
  streamErrorEventDto,
  todayDto,
  toolCallDto,
  transcriptEntryDto,
} from "./schemas-chat";
import type {
  collectionItemDto,
  collectionsDto,
  matchSuggestionDto,
  matchSuggestionsDto,
  priceReviewDto,
  priceReviewLineDto,
  reminderDraftInput,
} from "./schemas-money";
import type { cartonInvestigationDto, followUpItemDto, followUpsDto } from "./schemas-operations";

export type DraftSource = z.infer<typeof draftSourceDto>;
export type AssistantDraft = z.infer<typeof draftDto>;
export type WorkQueue = z.infer<typeof workQueueDto>;
export type WorkQueueSection = z.infer<typeof workQueueSectionDto>;
export type WorkQueueItem = z.infer<typeof workQueueItemDto>;
export type NextSteps = z.infer<typeof nextStepsDto>;
export type Blocker = z.infer<typeof blockerDto>;
export type ReplyDraftInput = z.infer<typeof replyDraftInput>;
export type ReplyDraft = z.infer<typeof replyDraftDto>;
export type ChatSummary = z.infer<typeof chatSummaryDto>;
export type ErrorExplanation = z.infer<typeof errorExplanationDto>;

export type PriceReview = z.infer<typeof priceReviewDto>;
export type PriceReviewLine = z.infer<typeof priceReviewLineDto>;
export type MatchSuggestions = z.infer<typeof matchSuggestionsDto>;
export type MatchSuggestion = z.infer<typeof matchSuggestionDto>;
export type Collections = z.infer<typeof collectionsDto>;
export type CollectionItem = z.infer<typeof collectionItemDto>;
export type ReminderDraftInput = z.infer<typeof reminderDraftInput>;

export type CartonInvestigation = z.infer<typeof cartonInvestigationDto>;
export type FollowUps = z.infer<typeof followUpsDto>;
export type FollowUpItem = z.infer<typeof followUpItemDto>;

export type ToolCall = z.infer<typeof toolCallDto>;
export type AnswerTable = z.infer<typeof answerTableDto>;
export type Answer = z.infer<typeof answerDto>;
export type TranscriptEntry = z.infer<typeof transcriptEntryDto>;
export type Conversation = z.infer<typeof conversationDto>;
export type ConversationPage = z.infer<typeof conversationPageDto>;
export type Capabilities = z.infer<typeof capabilitiesDto>;
export type Today = z.infer<typeof todayDto>;
export type AskInput = z.infer<typeof askInput>;
export type FeedbackInput = z.infer<typeof feedbackInput>;
export type StreamErrorEvent = z.infer<typeof streamErrorEventDto>;

export type MarkedAnswer = z.infer<typeof markedAnswerDto>;
export type MarkedAnswerPage = z.infer<typeof markedAnswerPageDto>;
export type MarkedAnswerParams = z.input<typeof markedAnswerParams>;
export type Usage = z.infer<typeof usageDto>;
export type UsageParams = z.infer<typeof usageParams>;
