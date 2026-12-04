import { useQuery } from "@tanstack/react-query";

import { CHAT_PERMISSIONS } from "@/constants";
import { CHAT_DOSSIER_QUERY_ROOT, CHAT_PROJECT_API } from "@/constants/chat-projects";

import { api } from "@/lib/api/client";
import { createMutation } from "@/lib/api/query-factory";
import { useCan } from "@/lib/auth/components/Can";

import { chatKeys } from "./keys";
import { movedMessageSchema, projectDossierSchema } from "./project-schemas";

export async function getProjectDossier(projectId: string, signal?: AbortSignal) {
  const { data } = await api.get<unknown>(CHAT_PROJECT_API.dossier(projectId), { signal });
  return projectDossierSchema.parse(data);
}
export async function moveProjectMessage(input: {
  id: string;
  messageId: string;
  projectId: string;
}) {
  const { data } = await api.post<unknown>(CHAT_PROJECT_API.move(input.id, input.messageId), {
    projectId: input.projectId,
  });
  return movedMessageSchema.parse(data);
}
export function useProjectDossier(projectId: string) {
  const canRead = useCan(CHAT_PERMISSIONS.read);
  return useQuery({
    queryKey: [...CHAT_DOSSIER_QUERY_ROOT, projectId],
    queryFn: ({ signal }) => getProjectDossier(projectId, signal),
    enabled: !!projectId && canRead,
  });
}
export const useMoveProjectMessage = createMutation(moveProjectMessage, {
  invalidate: [chatKeys.all, CHAT_DOSSIER_QUERY_ROOT],
  showErrorToast: false,
});
