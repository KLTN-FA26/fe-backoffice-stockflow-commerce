"use client";

import { useRouter } from "next/navigation";

import { ADMIN_ROUTES, CHAT_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { createMutation } from "@/lib/api/query-factory";
import { QUERY_ROOTS } from "@/lib/api/query-roots";
import { usePermissionChecker } from "@/lib/auth";
import { openProjectChat } from "@/lib/references/open-project-chat";

import { MessagesSquare } from "lucide-react";

import { ActionTrigger } from "@/components/shared/ObjectActions";
import { Button } from "@/components/ui/button";

const useOpen = createMutation(openProjectChat, { invalidate: [QUERY_ROOTS.chat] });

/**
 * "Mở chat dự án". `asMenuItem`: an `ActionTrigger`, for an object header's "⋯" menu (quote detail) rather than a
 * floating outline button.
 */
export function ProjectConversationAction({
  customerId,
  projectId,
  asMenuItem = false,
}: {
  customerId: string;
  projectId: string | null | undefined;
  asMenuItem?: boolean;
}) {
  const router = useRouter();
  const can = usePermissionChecker();
  const mutation = useOpen();
  if (!projectId || !can(CHAT_PERMISSIONS.create) || !can(CHAT_PERMISSIONS.read)) return null;
  const open = () =>
    mutation.mutate(
      { customerId, projectId },
      { onSuccess: (c) => router.push(ADMIN_ROUTES.chat.detail(c.id)) },
    );
  if (asMenuItem)
    return (
      <ActionTrigger
        icon={MessagesSquare}
        label={L.openProject}
        disabled={mutation.isPending}
        onClick={open}
      />
    );
  return (
    <Button type="button" variant="outline" size="sm" disabled={mutation.isPending} onClick={open}>
      {L.openProject}
    </Button>
  );
}
