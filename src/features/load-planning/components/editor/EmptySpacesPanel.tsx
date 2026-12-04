"use client";

import { cn } from "cn";

import { UI_LABELS } from "@/constants";

import { formatLWH } from "../../lib/dims";

import type { Space } from "../../lib/empty-spaces";

const S = UI_LABELS.loadPlan.editor.spaces;

/**
 * Chế độ "Xem chỗ trống": các khoảng trống lớn nhất kèm kích thước (D×R×C) ở bên cạnh, rê / chọn một dòng thì khối tương ứng
 * nổi lên trong khung 3D — nhìn hình 3D một mình không đọc được kích thước từng khoảng.
 */
export function EmptySpacesPanel({
  spaces,
  activeId,
  onActive,
}: {
  spaces: readonly Space[];
  activeId: string | null;
  onActive: (id: string | null) => void;
}) {
  return (
    <section aria-label={S.title} className="border-border-default space-y-2 rounded border p-3">
      <h3 className="text-ink-primary text-sm font-medium">{S.title}</h3>
      {spaces.length === 0 ? (
        <p className="text-ink-tertiary text-[0.8125rem]">{S.empty}</p>
      ) : (
        <ul className="max-h-48 space-y-0.5 overflow-y-auto">
          {spaces.map((space, index) => (
            <li key={space.id}>
              <button
                type="button"
                onMouseEnter={() => onActive(space.id)}
                onMouseLeave={() => onActive(null)}
                onFocus={() => onActive(space.id)}
                onBlur={() => onActive(null)}
                className={cn(
                  "hover:bg-bg-subtle w-full rounded px-2 py-1 text-left text-xs tabular-nums",
                  activeId === space.id && "bg-bg-subtle font-semibold",
                )}
              >
                {S.item(index + 1, formatLWH(space))}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
