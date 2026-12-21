/**
 * Chat — cards Sales send (S18): transfer details. A quote request card has no server action any more (HOP-DONG-API
 * §6.9: `CONFIRM_REQUEST` is navigation; the staff card action endpoint is gone).
 */

import { api } from "@/lib/api/client";

import { chatMessageSchema } from "./schemas";

const conv = (id: string, suffix = "") => `/chat/conversations/${encodeURIComponent(id)}${suffix}`;
const parseMessage = (data: unknown) => chatMessageSchema.parse(data);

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
