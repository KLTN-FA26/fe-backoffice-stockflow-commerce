import { z } from "zod";

import { CHAT_PROJECT_API } from "@/constants/chat-projects";

import { api } from "@/lib/api/client";

/** StaffChatService.open resolves DESIGN_PROJECT and finds or creates its open conversation. */
export async function openProjectChat(input: { customerId: string; projectId: string }) {
  const { data } = await api.post<unknown>(CHAT_PROJECT_API.conversations, {
    customerId: input.customerId,
    contextKind: "DESIGN_PROJECT",
    contextId: input.projectId,
  });
  return z.object({ id: z.string(), reused: z.boolean().nullish() }).parse(data);
}
