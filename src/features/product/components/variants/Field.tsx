import { FIELD_LABEL_CLASS } from "@/components/shared/FormField";
import { Label } from "@/components/ui/label";

/** Nhãn + ô nhập + gợi ý + lỗi inline — dùng chung cho form biến thể và giá bán. */
export function Field({
  label,
  id,
  required = false,
  hint,
  error,
  children,
}: {
  label: string;
  id: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className={FIELD_LABEL_CLASS}>
        <span>
          {label} {required && <span className="text-danger">*</span>}
        </span>
      </Label>
      {children}
      {hint && <p className="text-ink-tertiary text-xs">{hint}</p>}
      {error && <p className="text-danger text-xs">{error}</p>}
    </div>
  );
}
