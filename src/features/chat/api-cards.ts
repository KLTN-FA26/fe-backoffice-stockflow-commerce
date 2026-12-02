/**
 * Chat — cards Sales act on (S17, S18): create a quote from a quote request card, send transfer details.
 */

import { api } from "@/lib/api/client";

import { chatMessageSchema } from "./schemas";

const conv = (id: string, suffix = "") => `/chat/conversations/${encodeURIComponent(id)}${suffix}`;
const parseMessage = (data: unknown) => chatMessageSchema.parse(data);

/** S17: hành động của Sale trên thẻ — chỉ `CREATE_QUOTE` có nghĩa; trả thẻ đã ACTED kèm `payload.quoteId`. */
export async function staffCardAction(input: { id: string; messageId: string; action: string }) {
  const { data } = await api.post<unknown>(
    conv(input.id, `/cards/${encodeURIComponent(input.messageId)}/actions`),
    {
      action: input.action,
    },
  );
  return parseMessage(data);
}

/** S18: thẻ thông tin chuyển khoản (BR-06) — `reminder` = thẻ nhắc thanh toán. */
export async function sendTransferDetails(input: {
  id: string;
  installmentId: string;
  reminder: boolean;
}) {
  const { data } = await api.post<unknown>(conv(input.id, "/cards/transfer-details"), {
    installmentId: input.installmentId,
    reminder: input.reminder,
  });
  return parseMessage(data);
}
