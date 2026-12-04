"use client";

import Link from "next/link";
import { useContext, useState } from "react";

import { ADMIN_ROUTES, DESIGN_QUOTE_REQUEST_PERMISSIONS } from "@/constants";
import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { ApiError } from "@/lib/api/error";
import { useAuthStore, usePermissionChecker } from "@/lib/auth";
import { useCustomerDesignProjects } from "@/lib/references/customer-projects";

import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { chatErrorMessage } from "../../mutations";
import { useMoveProjectMessage } from "../../project-api";
import { mayMoveCustomerMessage } from "../../project-selectors";
import { ProjectMessageContext } from "./message-context";
import { ProjectPicker } from "./ProjectPicker";

import type { ChatMessage } from "../../schemas";

export function MoveMessageAction({ message }: { message: ChatMessage }) {
  const conversation = useContext(ProjectMessageContext);
  const can = usePermissionChecker();
  const meId = useAuthStore((s) => s.user?.userId ?? null);
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("");
  const mutation = useMoveProjectMessage();
  const projects = useCustomerDesignProjects(conversation?.customerId ?? "");
  // Moving needs a project to move to: once the list is known to hold none, the action is noise.
  const noTarget =
    projects.isSuccess && !projects.data.some((p) => p.id !== conversation?.project?.id);
  if (
    noTarget ||
    !mayMoveCustomerMessage(conversation, message, meId, can) ||
    !can(DESIGN_QUOTE_REQUEST_PERMISSIONS.read) ||
    !conversation
  )
    return null;
  const error = mutation.error;
  const errorText =
    error instanceof ApiError && error.code in L.errors
      ? L.errors[error.code as keyof typeof L.errors]
      : error
        ? chatErrorMessage(error)
        : null;
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          mutation.reset();
          setProjectId("");
          setOpen(true);
        }}
      >
        {L.move}
      </Button>
      <FormDialog open={open} onOpenChange={setOpen}>
        <FormDialogBody
          title={L.move}
          description={L.move}
          submitLabel={L.move}
          canSubmit={!!projectId && !mutation.isSuccess}
          isPending={mutation.isPending}
          error={errorText}
          onCancel={() => setOpen(false)}
          onSubmit={() =>
            mutation.mutate({ id: message.conversationId, messageId: message.id, projectId })
          }
        >
          <ProjectPicker
            customerId={conversation.customerId}
            value={projectId}
            onChange={setProjectId}
            excludeId={conversation.project?.id}
          />
          {mutation.data && (
            <div role="status" className="space-y-2">
              <p>{mutation.data.replayed ? L.replayed : L.moved}</p>
              <Link
                href={ADMIN_ROUTES.chat.detail(mutation.data.conversationId)}
                className="text-accent-text hover:underline"
              >
                {L.openTarget}
              </Link>
            </div>
          )}
        </FormDialogBody>
      </FormDialog>
    </>
  );
}
