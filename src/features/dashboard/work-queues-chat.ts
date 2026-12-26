/** Rows about chat that more than one work profile has. */
import { ADMIN_ROUTES, CHAT_INTERNAL_REQUEST_PERMISSIONS } from "@/constants";
import { WORK_QUEUE_API as API, WORK_QUEUE_LABELS } from "@/constants/dashboard";

import { row } from "./work-queue-row";

import type { WorkQueueRow } from "./work-queue-row";

/**
 * Questions colleagues asked this person from a customer's chat and are waiting on. The list reads the same two keys from
 * its address, so the figure is the number of rows it opens on.
 */
export const internalQuestionsRow = (): WorkQueueRow =>
  row(
    "internal-questions",
    WORK_QUEUE_LABELS.rows.internalQuestions,
    [CHAT_INTERNAL_REQUEST_PERMISSIONS.viewPage, CHAT_INTERNAL_REQUEST_PERMISSIONS.read],
    API.internalQuestions,
    { side: "ASSIGNED", status: "OPEN" },
    ADMIN_ROUTES.chat.requests.list,
  );
