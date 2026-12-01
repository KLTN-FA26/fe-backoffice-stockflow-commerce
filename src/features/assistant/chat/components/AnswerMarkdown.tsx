"use client";

import Markdown from "react-markdown";
import Link from "next/link";

import { safeAdminHref } from "../../selectors";
import { remarkAnswerCodes } from "../remark-answer-codes";

import type { Components } from "react-markdown";

/**
 * Câu trả lời markdown AN TOÀN (kế hoạch v2 §1b): KHÔNG `rehype-raw` → HTML thô trong câu trả lời hiện thành chữ, không
 * thành thẻ. Link chỉ khi đường dẫn bắt đầu `/admin/` (`safeAdminHref`), đi bằng `next/link`; link ngoài, `javascript:`,
 * `//host` → chữ thường. Ảnh không tải (chỉ hiện chữ thay thế): câu trả lời không được kéo tài nguyên từ ngoài.
 * Nạp qua `next/dynamic` (`AnswerBody`) để thư viện markdown không vào bundle đầu của mọi trang admin.
 */
const COMPONENTS: Components = {
  a: ({ href, children }) => {
    const safe = safeAdminHref(href);
    if (!safe) return <span>{children}</span>;
    return (
      <Link
        href={safe}
        className="text-accent-text focus-visible:ring-border-strong rounded-(--r-sm) font-[family-name:var(--font-mono)] underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
      >
        {children}
      </Link>
    );
  },
  img: ({ alt }) => <span>{alt}</span>,
  mark: ({ children }) => (
    <mark className="bg-warning/10 text-ink-primary rounded-(--r-sm) px-0.5 font-medium tabular-nums">
      {children}
    </mark>
  ),
  h1: ({ children }) => <p className="font-semibold">{children}</p>,
  h2: ({ children }) => <p className="font-semibold">{children}</p>,
  h3: ({ children }) => <p className="font-semibold">{children}</p>,
  h4: ({ children }) => <p className="font-semibold">{children}</p>,
  h5: ({ children }) => <p className="font-semibold">{children}</p>,
  h6: ({ children }) => <p className="font-semibold">{children}</p>,
  ul: ({ children }) => <ul className="list-disc space-y-0.5 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-0.5 pl-5">{children}</ol>,
  code: ({ children }) => (
    <code className="bg-bg-subtle rounded-(--r-sm) px-1 font-[family-name:var(--font-mono)] text-[0.8125em]">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre className="bg-bg-subtle overflow-x-auto rounded-(--r-sm) p-2 whitespace-pre-wrap">
      {children}
    </pre>
  ),
};

export function AnswerMarkdown({
  text,
  unverified,
}: {
  text: string;
  /** `unverifiedNumbers` + `unverifiedCodes`: tô nền tông warning alpha thấp, chữ ink. */
  unverified: readonly string[];
}) {
  return (
    <div className="text-ink-primary space-y-2 text-[0.8125rem] leading-relaxed break-words">
      <Markdown remarkPlugins={[[remarkAnswerCodes, { unverified }]]} components={COMPONENTS}>
        {text}
      </Markdown>
    </div>
  );
}
