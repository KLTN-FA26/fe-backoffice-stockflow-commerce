"use client";

import { CHAT_PERMISSIONS, DESIGN_QUOTE_REQUEST_LABELS as COPY } from "@/constants";

import { useCan } from "@/lib/auth";

import { ProjectConversationAction } from "@/components/backoffice/ProjectConversationAction";
import { ActionTrigger, ObjectActions } from "@/components/shared/ObjectActions";

import { useCloseProjectQuoteRequest } from "../../mutations";
import { CloseRequestDialog } from "../CloseRequestDialog";
import { REQUEST_ACTION_ICON, useQuoteRequestActions } from "../useQuoteRequestActions";

import type { QuoteRequestAction } from "../../lifecycle";
import type { ProjectQuoteRequest } from "../../types";

/**
 * Nút ở đầu trang chi tiết yêu cầu: "Chốt yêu cầu" (đã chốt: "Yêu cầu xin giá") là nút chính, việc khác trong "▾". Người mở
 * được hội thoại mới thì mở chat của dự án (có sẵn thì vào, chưa có thì tạo); người chỉ được đọc thì mở hộp thư của khách.
 */
export function RequestHeaderActions({ request }: { request: ProjectQuoteRequest }) {
  const close = useCloseProjectQuoteRequest();
  const { actions, busy, run, closing, setClosing } = useQuoteRequestActions(request, close);
  const startsChat = useCan(CHAT_PERMISSIONS.create) && !!request.projectId;
  const primary = actions.find((action) => action.id === "create-quote" && action.enabled);
  const menu = actions.filter(
    (action) => action !== primary && !(action.id === "open-chat" && startsChat),
  );
  const chat = startsChat && actions.some((action) => action.id === "open-chat");

  const trigger = (action: QuoteRequestAction) => (
    <ActionTrigger
      key={action.id}
      icon={REQUEST_ACTION_ICON[action.id]}
      label={action.label}
      hint={action.hint}
      disabled={!action.enabled || busy(action)}
      danger={action.id === "close"}
      onClick={() => run(action.id)}
    />
  );

  return (
    <>
      <ObjectActions
        split
        primary={primary && trigger(primary)}
        menuLabel={COPY.moreActions}
        hasMenu={chat || menu.length > 0}
      >
        {chat && (
          <ProjectConversationAction
            customerId={request.customerId}
            projectId={request.projectId}
            asMenuItem
          />
        )}
        {menu.map(trigger)}
      </ObjectActions>
      <CloseRequestDialog
        requestId={request.id}
        close={close}
        open={closing}
        onOpenChange={setClosing}
      />
    </>
  );
}
