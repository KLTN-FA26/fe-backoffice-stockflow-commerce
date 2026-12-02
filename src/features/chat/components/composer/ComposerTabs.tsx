"use client";

import { cn } from "cn";
import { AtSign, Lock, MessageSquareText } from "lucide-react";

import { CHAT_COMPOSER_LABELS } from "@/constants";
import { CHAT_SHORTCUT_LABELS } from "@/constants/labels-chat-workspace";
import { Button } from "@/components/ui/button";

export type ComposerMode = "reply" | "note";

/** A key chip ("R", "Ctrl"), as in the mockup. */
export function Kbd({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden
      className="border-border-default bg-bg-surface text-ink-secondary rounded-[var(--r-sm)] border px-1 font-[family-name:var(--font-mono)] text-[0.6875rem] leading-4 font-normal"
    >
      {children}
    </kbd>
  );
}

/**
 * "Trả lời khách (R)" / "Ghi chú nội bộ (N)" — only the kinds the viewer may send. A radio group (one choice, arrow
 * keys) whose choice restyles the whole composer; the shortcut is printed on each tab (D12.4).
 */
export function ComposerTabs({
  mode,
  canReply,
  canNote,
  onChange,
}: {
  mode: ComposerMode;
  canReply: boolean;
  canNote: boolean;
  onChange: (mode: ComposerMode) => void;
}) {
  const tab = (value: ComposerMode, label: string, key: string) => {
    const active = mode === value;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={active}
        aria-keyshortcuts={key}
        tabIndex={active ? 0 : -1}
        onClick={() => onChange(value)}
        className={cn(
          "focus-visible:ring-border-strong inline-flex h-8 items-center gap-1.5 rounded-[var(--r-md)] px-3 text-[0.8125rem] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none",
          !active && "text-ink-secondary hover:text-ink-primary",
          active && value === "reply" && "bg-bg-muted text-ink-primary",
          active && value === "note" && "bg-warning/15 text-warning-ink",
        )}
      >
        {value === "note" && <Lock aria-hidden className="size-3.5" />}
        {label}
        <Kbd>{key}</Kbd>
      </button>
    );
  };
  return (
    <div
      role="radiogroup"
      aria-label={CHAT_COMPOSER_LABELS.modeGroup}
      className="flex gap-1 px-2 pt-2"
      onKeyDown={(event) => {
        if (!canReply || !canNote) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          onChange(mode === "reply" ? "note" : "reply");
        }
      }}
    >
      {canReply && tab("reply", CHAT_COMPOSER_LABELS.replyMode, CHAT_SHORTCUT_LABELS.reply)}
      {canNote && tab("note", CHAT_COMPOSER_LABELS.noteMode, CHAT_SHORTCUT_LABELS.note)}
    </div>
  );
}

/**
 * BO-UX-43: says in words and with an icon where the text goes — the tint alone is not enough (WCAG 1.4.1). The field
 * points at it (`aria-describedby`), so a screen reader hears the mode with the field.
 */
export function ComposerHint({ id, mode }: { id: string; mode: ComposerMode }) {
  const note = mode === "note";
  const Icon = note ? Lock : MessageSquareText;
  return (
    <p
      id={id}
      aria-live="polite"
      className={cn(
        "flex items-center gap-1.5 px-3.5 pt-1.5 text-xs",
        note ? "text-warning-ink font-medium" : "text-ink-tertiary",
      )}
    >
      <Icon aria-hidden className="size-3 shrink-0" />
      {note ? CHAT_COMPOSER_LABELS.noteBanner : CHAT_COMPOSER_LABELS.replyBanner}
    </p>
  );
}

/** BO-UX-43: a reply to the customer that @mentions someone was probably meant as an internal note. */
export function ReplyMentionWarning({ onSwitch }: { onSwitch: () => void }) {
  return (
    <div
      role="status"
      className="border-warning/40 bg-warning/10 text-ink-primary mx-3 flex flex-wrap items-center gap-2 rounded-[var(--r-sm)] border px-2 py-1 text-xs"
    >
      <AtSign aria-hidden className="size-3.5 shrink-0" />
      <span className="flex-1">{CHAT_COMPOSER_LABELS.mentionInReply}</span>
      <Button type="button" size="sm" variant="outline" onClick={onSwitch}>
        <Lock className="size-3.5" />
        {CHAT_COMPOSER_LABELS.switchToNote}
      </Button>
    </div>
  );
}
