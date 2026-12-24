"use client";

import {
  AlarmClock,
  AlarmClockOff,
  ArrowUpRight,
  Clock,
  FileSymlink,
  HandHelping,
  MessageCircle,
  ReceiptText,
  RotateCcw,
  UserCheck,
  UserRoundPlus,
  Users,
} from "lucide-react";

import { CHAT_PROJECT_LABELS } from "@/constants/chat-projects";
import { CHAT_THREAD_LABELS } from "@/constants/labels-chat-workspace";

import { RowActionsMenu } from "@/components/shared/RowActionsMenu";

import type { RowAction } from "@/components/shared/RowActionsMenu";
import type { ConversationActions } from "../../actions";
import type { ThreadActionsState } from "./use-thread-actions";

/**
 * The ⋯ menu (§4.2 `ThreadMoreMenu`): every item comes from `allowedActions` (lifecycle.ts), never an if/else of its
 * own; a move already offered as a header button beside it is not repeated. Icon + words (backoffice-erp-ui A6).
 */
export function ThreadMoreMenu({
  actions,
  state,
  primary,
  beside,
  onQuickQuote,
}: {
  actions: ConversationActions;
  state: ThreadActionsState;
  primary: string | null;
  /** Wide pane: the quick quote and transfer buttons show beside the menu, so their items are left out. */
  beside: boolean;
  /** Set when the quick quote is allowed (quote gate + permissions, `useCanQuickQuote`); null hides the item. */
  onQuickQuote: (() => void) | null;
}) {
  const L = CHAT_THREAD_LABELS;
  const items: (RowAction & { show: boolean })[] = [
    { show: actions.claim, label: L.claim, icon: UserCheck, onSelect: state.claim },
    { show: actions.takeOver, label: L.takeOver, icon: HandHelping, onSelect: state.takeOver },
    {
      show: !beside && (actions.transfer || actions.assign),
      label: actions.assign ? L.assign : L.transfer,
      icon: UserRoundPlus,
      onSelect: () => state.setDialog("transfer"),
    },
    {
      show: !beside && !!onQuickQuote,
      label: CHAT_PROJECT_LABELS.quick,
      icon: ReceiptText,
      onSelect: () => onQuickQuote?.(),
    },
    { show: actions.resume, label: L.resume, icon: MessageCircle, onSelect: state.resume },
    {
      show: actions.waitCustomer,
      label: L.waitCustomer,
      icon: Clock,
      onSelect: state.waitCustomer,
    },
    {
      show: actions.askInternal,
      label: L.askInternal,
      icon: Users,
      onSelect: () => state.setDialog("askInternal"),
    },
    {
      show: actions.escalate,
      label: L.escalate,
      icon: ArrowUpRight,
      onSelect: () => state.setDialog("escalate"),
    },
    {
      show: actions.snooze,
      label: L.snooze,
      icon: AlarmClock,
      onSelect: () => state.setDialog("snooze"),
    },
    { show: actions.unsnooze, label: L.unsnooze, icon: AlarmClockOff, onSelect: state.unsnooze },
    { show: actions.reopen, label: L.reopen, icon: RotateCcw, onSelect: state.reopen },
    {
      show: actions.attach,
      label: L.attach,
      icon: FileSymlink,
      onSelect: () => state.setDialog("attach"),
    },
  ];
  const shown = items
    .filter((item) => item.show && item.label !== primary)
    .map(({ show: _show, ...item }) => ({ ...item, disabled: state.pending }));
  return <RowActionsMenu label={L.more} actions={shown} />;
}
