import { PRODUCTION_LABELS } from "@/constants/labels-production";
import { PRODUCTION_MAIL } from "@/constants/production";
import { PRODUCTION_MAIL_TYPES as MAIL } from "@/constants/production-samples";

import { formatDateTime } from "@/lib/format/date";

import type { ProductionOrderDispatch } from "./types";

type Attempt = ProductionOrderDispatch["messages"]["items"][number];
const L = PRODUCTION_LABELS.dispatch;

/** A mail banner: `info` while the system still retries by itself, `warning` once it gave up. */
export interface MailNotice {
  text: string;
  tone: "info" | "warning";
  canResend: boolean;
}

/** BE before `mailType`: the template code (`message`) names the kind. */
const TYPE_BY_MESSAGE: Readonly<Record<string, string>> = {
  [PRODUCTION_MAIL.sent]: MAIL.sent,
  [PRODUCTION_MAIL.sampleApproved]: MAIL.sampleApproved,
  [PRODUCTION_MAIL.stopped]: MAIL.stopped,
};

/** The stable kind of a mail (SENT | SAMPLE_APPROVED | STOPPED); an unknown kind stays its own key and shows nothing. */
export const mailTypeOf = (attempt: Attempt): string =>
  attempt.mailType ?? TYPE_BY_MESSAGE[attempt.message] ?? attempt.message;

/**
 * The latest attempt of each mail type, keyed by `mailType`. BE `latest[]` is authoritative (one per type, whatever page
 * the history is on); an older BE without it → computed from the history page at hand. Each type has its own reference
 * and retry counter (ProductionOrderMailListener.reference), so attempts are never compared across types.
 */
export function latestMailAttempts(dispatch: ProductionOrderDispatch | undefined) {
  const latest = new Map<string, Attempt>();
  if (!dispatch || dispatch.channel !== "EMAIL") return latest;
  for (const attempt of dispatch.latest ?? dispatch.messages.items) {
    const type = mailTypeOf(attempt);
    const before = latest.get(type);
    if (!before || compare(attempt, before) > 0) latest.set(type, attempt);
  }
  return latest;
}

function compare(a: Attempt, b: Attempt) {
  return (
    a.generation - b.generation ||
    a.attemptNumber - b.attemptNumber ||
    (a.attemptedAt ?? "").localeCompare(b.attemptedAt ?? "")
  );
}

// Tolerant of a BE without `gaveUp`: a FAILED attempt below the 5th is then taken as still retrying automatically.
const retrying = (attempt: Attempt) =>
  attempt.gaveUp != null ? !attempt.gaveUp : attempt.attemptNumber < PRODUCTION_MAIL.maxAttempts;

const withNext = (text: string, attempt: Attempt) =>
  attempt.nextAttemptAt ? `${text} ${L.retryNext(formatDateTime(attempt.nextAttemptAt))}` : text;

const RETRYING_TEXT: Readonly<Record<string, string>> = {
  [MAIL.sent]: L.mailRetrying,
  [MAIL.sampleApproved]: L.sampleApprovalMailRetrying,
  [MAIL.stopped]: L.stoppedMailRetrying,
};
const FAILED_TEXT: Readonly<Record<string, string>> = {
  [MAIL.sent]: L.mailFailed,
  [MAIL.sampleApproved]: L.sampleApprovalMailFailed,
  [MAIL.stopped]: L.stoppedMailFailed,
};

/**
 * Top-of-page banners, one per mail type whose latest attempt failed. The order mail warns only while the order is
 * still SENT (not yet accepted); afterwards the producer evidently has it and the dispatch tab shows a neutral note.
 * A stop is never re-sent (ProductionOrderMailResends), so its banner offers no resend.
 */
export function mailFailureNotices(
  dispatch: ProductionOrderDispatch | undefined,
  status: string,
): MailNotice[] {
  const notices: MailNotice[] = [];
  for (const [type, attempt] of latestMailAttempts(dispatch)) {
    const retryingText = RETRYING_TEXT[type];
    const failedText = FAILED_TEXT[type];
    if (attempt.status !== PRODUCTION_MAIL.failed || !retryingText || !failedText) continue;
    if (type === MAIL.sent && status !== PRODUCTION_MAIL.awaitingAcceptance) continue;
    const pending = retrying(attempt);
    notices.push({
      text: pending ? withNext(retryingText, attempt) : failedText,
      tone: pending ? "info" : "warning",
      canResend: !pending && type !== MAIL.stopped,
    });
  }
  return notices;
}

/** Neutral note in the dispatch tab once the order left SENT but its order mail's latest attempt failed. */
export function orderMailNote(dispatch: ProductionOrderDispatch, status: string) {
  const attempt = latestMailAttempts(dispatch).get(MAIL.sent);
  return status !== PRODUCTION_MAIL.awaitingAcceptance && attempt?.status === PRODUCTION_MAIL.failed
    ? L.lastOrderMailFailed
    : null;
}

/** ProductionOrderMailResends.latest: sample approval once attempted, otherwise the order. */
export function mailRetryPending(dispatch: ProductionOrderDispatch | undefined) {
  const latest = latestMailAttempts(dispatch);
  const attempt = latest.get(MAIL.sampleApproved) ?? latest.get(MAIL.sent);
  return (
    attempt?.status === PRODUCTION_MAIL.pending ||
    (attempt?.status === PRODUCTION_MAIL.failed && retrying(attempt))
  );
}

/** BE refuses a resend while the latest message is on its way, and never re-sends after a stop. */
export const mailCanResend = (dispatch: ProductionOrderDispatch | undefined) =>
  !mailRetryPending(dispatch) &&
  latestMailAttempts(dispatch).get(MAIL.stopped)?.status !== PRODUCTION_MAIL.failed;
