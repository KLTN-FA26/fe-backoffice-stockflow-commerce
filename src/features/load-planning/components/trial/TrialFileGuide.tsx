import { TRIAL_LABELS } from "@/constants";
import { Badge } from "@/components/ui/badge";

const L = TRIAL_LABELS.guide;

/**
 * "Cách đọc file" (artboard `thuc-hien-don--load-estimates-trial`): cột nào bắt buộc, cột nào tuỳ chọn, đơn vị, và một dòng =
 * một dòng hàng (chế độ Giữ nguyên dòng). Nội dung phụ: `TrialUpload` chỉ dựng khi người dùng mở "Cách đọc file ▸" cạnh nút
 * "Tải file mẫu". Chỉ là chữ giải thích, không có thao tác.
 */
export function TrialFileGuide({ id }: { id?: string }) {
  return (
    <aside id={id} aria-label={L.title} className="space-y-3 text-[0.8125rem]">
      <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {L.columns.map((column) => (
          <div
            key={column.name}
            className="flex items-start justify-between gap-2 border-b border-[var(--table-line)] py-1.5"
          >
            <div className="min-w-0">
              <dt className="text-ink-primary font-mono text-xs">{column.name}</dt>
              <dd className="text-ink-tertiary text-xs">{column.note}</dd>
            </div>
            <Badge variant={column.required ? "secondary" : "outline"}>
              {column.required ? L.required : L.optional}
            </Badge>
          </div>
        ))}
      </dl>
      <p className="text-ink-secondary text-xs">{L.units}</p>
      <p className="text-ink-secondary text-xs">{L.lines}</p>
    </aside>
  );
}
