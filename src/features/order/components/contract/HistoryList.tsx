import type { ReactNode } from "react";

/**
 * Nhóm trong mục "Lịch sử hợp đồng": dải tiêu đề nhỏ nền `bg.subtle` (như header bảng) rồi danh sách dòng. Các nhóm xếp
 * liền nhau trong một panel `flush`, nên lịch sử đọc như một bảng thống nhất.
 */
export function HistoryGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="border-t border-(--table-line) first:border-t-0">
      <h3 className="bg-bg-subtle text-ink-secondary border-b border-(--table-line) px-4 py-1.5 text-xs font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * Một dòng lịch sử: tiêu đề (mã, trạng thái) + dòng phụ (người, thời điểm) bên trái, nội dung phải (số tiền / nút tải) căn
 * phải — mọi dòng cùng một khuôn.
 */
export function HistoryRow({
  title,
  meta = [],
  note,
  aside,
}: {
  title: ReactNode;
  meta?: readonly (string | null | undefined | false)[];
  note?: ReactNode;
  aside?: ReactNode;
}) {
  const metaText = meta.filter(Boolean).join(" · ");
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-2.5">
      <div className="min-w-0 space-y-0.5">
        <div className="text-ink-primary flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {title}
        </div>
        {metaText && <p className="text-ink-secondary text-xs">{metaText}</p>}
        {note && <p className="text-ink-secondary text-xs break-words">{note}</p>}
      </div>
      {aside && <div className="shrink-0 text-right">{aside}</div>}
    </li>
  );
}
