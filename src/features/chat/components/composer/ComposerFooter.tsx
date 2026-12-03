"use client";

import { cn } from "cn";
import { AtSign, LoaderCircle, Lock, Paperclip, Send, X } from "lucide-react";

import { CHAT_COMPOSER_LABELS } from "@/constants";
import { CHAT_COMPOSER_TOOL_LABELS, CHAT_SHORTCUT_LABELS } from "@/constants/labels-chat-workspace";
import { fileTooLargeMessage, uploadFileMaxBytes } from "@/constants/upload-limits";
import { Button } from "@/components/ui/button";

import { CannedPicker } from "../CannedPicker";

import { Kbd } from "./ComposerTabs";

import type { ReactNode } from "react";
import type { ComposerMode } from "./ComposerTabs";

const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
const TOOL =
  "text-ink-tertiary hover:bg-bg-muted hover:text-ink-primary focus-within:ring-border-strong grid size-8 cursor-pointer place-items-center rounded-[var(--r-md)] focus-within:ring-2";

/**
 * The composer's foot (the mockup's `.cfoot`): attach (reply), canned responses (reply), @ (note), the send hint and
 * the primary button — "Gửi cho khách" in brand ink, or "Lưu ghi chú" in the note's amber with a lock.
 */
export function ComposerFooter({
  conversationId,
  tabs,
  mode,
  file,
  canUseCanned,
  canSend,
  pending,
  onFile,
  onError,
  onCanned,
  onMention,
  onSend,
}: {
  conversationId: string;
  /** The mode tabs, on the same row as the tools (one compact row, owner feedback 2026-12-03). */
  tabs: ReactNode;
  mode: ComposerMode;
  file: File | null;
  canUseCanned: boolean;
  canSend: boolean;
  pending: boolean;
  onFile: (file: File | null) => void;
  onError: (message: string | null) => void;
  onCanned: (text: string) => void;
  onMention: () => void;
  onSend: () => void;
}) {
  const note = mode === "note";
  return (
    <div className="flex flex-wrap items-center gap-1 px-1.5 pb-1.5">
      {tabs}
      <span aria-hidden className="bg-border-default mx-1 h-5 w-px" />
      {!note && (
        <label className={TOOL} title={CHAT_COMPOSER_TOOL_LABELS.attach}>
          <Paperclip aria-hidden className="size-4" />
          <input
            type="file"
            accept={ACCEPT}
            className="sr-only"
            aria-label={CHAT_COMPOSER_TOOL_LABELS.attachAria}
            onChange={(event) => {
              const picked = event.target.files?.[0] ?? null;
              // BE FileCategory.CHAT_ATTACHMENT = 20 MB: refused here, never uploaded to get a 413
              if (picked && picked.size > uploadFileMaxBytes("chatAttachment")) {
                onFile(null);
                onError(fileTooLargeMessage("chatAttachment"));
                event.target.value = "";
                return;
              }
              onError(null);
              onFile(picked);
              event.target.value = "";
            }}
          />
        </label>
      )}
      {!note && canUseCanned && <CannedPicker conversationId={conversationId} onPick={onCanned} />}
      {note && (
        <button
          type="button"
          className={TOOL}
          aria-label={CHAT_COMPOSER_TOOL_LABELS.mention}
          onClick={onMention}
        >
          <AtSign aria-hidden className="size-4" />
        </button>
      )}
      {file && !note && (
        <span className="border-border-default text-ink-secondary inline-flex max-w-48 items-center gap-1 rounded-full border px-2 py-0.5 text-xs">
          <span className="truncate">{file.name}</span>
          <button
            type="button"
            aria-label={CHAT_COMPOSER_TOOL_LABELS.removeFile}
            onClick={() => onFile(null)}
          >
            <X aria-hidden className="size-3" />
          </button>
        </span>
      )}
      <span className="text-ink-tertiary mr-2 ml-auto hidden items-center gap-1 text-[0.6875rem] @xl/pane:inline-flex">
        <Kbd>{CHAT_SHORTCUT_LABELS.send[0]}</Kbd>
        <span aria-hidden>+</span>
        <Kbd>{CHAT_SHORTCUT_LABELS.send[1]}</Kbd>
        <span className="sr-only">{CHAT_SHORTCUT_LABELS.send.join(" + ")}</span>
        {CHAT_COMPOSER_TOOL_LABELS.sendHint}
      </span>
      <Button
        type="button"
        disabled={!canSend}
        aria-keyshortcuts="Control+Enter Meta+Enter"
        onClick={onSend}
        className={cn(
          "h-8 rounded-[var(--r-md)] px-4 text-[0.8125rem] font-semibold @max-xl/pane:ml-auto",
          note && "bg-warning-ink text-ink-inverse hover:bg-warning-ink/90",
        )}
      >
        {pending ? (
          <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
        ) : note ? (
          <Lock aria-hidden className="size-3.5" />
        ) : (
          <Send aria-hidden className="size-3.5" />
        )}
        {note ? CHAT_COMPOSER_LABELS.sendNote : CHAT_COMPOSER_LABELS.sendReply}
      </Button>
    </div>
  );
}
