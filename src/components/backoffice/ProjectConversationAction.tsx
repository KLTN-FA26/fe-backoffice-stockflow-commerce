"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, CHAT_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { usePermissionChecker } from "@/lib/auth";
import { openProjectChat } from "@/lib/references/open-project-chat";

import { Button } from "@/components/ui/button";

const useOpen = createMutation(openProjectChat, { invalidate: [QUERY_ROOTS.chat] });

export function ProjectConversationAction({
  customerId,
  projectId,
}: {
  customerId: string;
  projectId: string | null | undefined;
}) {
  const router = useRouter();
  const can = usePermissionChecker();
  const mutation = useOpen();
  if (!projectId || !can(CHAT_PERMISSIONS.create) || !can(CHAT_PERMISSIONS.read)) return null;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={mutation.isPending}
      onClick={() =>
        mutation.mutate(
          { customerId, projectId },
          { onSuccess: (c) => router.push(ADMIN_ROUTES.chat.detail(c.id)) },
        )
      }
    >
      {L.openProject}
    </Button>
  );
}
