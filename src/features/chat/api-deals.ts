/**
 * Chat by deal, option A — API layer (contract `chat-deal-api.md` §4, §6; BE branch `feat/chat-by-deal`): the
 * conversation's deals (filter row + dossier) and tagging a deal-less message later. Reading a thread filtered by a
 * deal is `listMessages(..., deal)` in `api.ts`. Parse at the boundary.
 */

import { api } from "@/lib/api/client";

import { chatDealsSchema, chatMessageSchema } from "./schemas";

const conv = (id: string, suffix: string) =>
  `/chat/conversations/${encodeURIComponent(id)}${suffix}`;

/** §6: every deal with a message here, plus (project conversation) every deal of the project; staff `READ`. */
export async function getConversationDeals(id: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(conv(id, "/deals"), { signal });
  return chatDealsSchema.parse(data);
}

/**
 * §4 "Gắn vào deal": adds the label to a person's text, file or note that has no deal yet; nothing else of the message
 * changes. The same deal again answers 200 unchanged (a retry is safe); there is no untagging.
 */
export async function tagMessageDeal(input: { id: string; messageId: string; deal: string }) {
  const { data } = await api.post<unknown>(
    conv(input.id, `/messages/${encodeURIComponent(input.messageId)}/deal`),
    { deal: input.deal },
  );
  return chatMessageSchema.parse(data);
}
