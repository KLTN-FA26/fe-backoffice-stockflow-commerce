import { cn } from "cn";

interface ParcelCodeProps {
  /** LPN của thùng (docs 08 §4.3 bước 6: mã kiện = LPN). BE cũ chưa trả thì chỉ hiện mã nhãn. */
  lpn?: string | null;
  /** Mã nhãn `SO-…-C1` — hiện nhỏ bên dưới khi không có mã trên nhãn vận chuyển. */
  labelCode: string;
  /** Mã trên nhãn vận chuyển `SO-…-C1-V2` (mục 6): mã chính, hiện TRƯỚC LPN. */
  labelBarcode?: string | null;
  className?: string;
}

/** Mã kiện trên màn xếp xe: mã trên nhãn vận chuyển là mã chính (mục 6), LPN nhỏ bên dưới; BE cũ thì LPN rồi mã nhãn (WF4-F5). */
export function ParcelCode({ lpn, labelCode, labelBarcode, className }: ParcelCodeProps) {
  if (labelBarcode) {
    return (
      <span className={cn("inline-flex flex-col", className)}>
        <span>{labelBarcode}</span>
        {lpn && lpn !== labelBarcode && (
          <span className="text-ink-tertiary text-xs font-normal">{lpn}</span>
        )}
      </span>
    );
  }
  if (!lpn || lpn === labelCode) return <span className={className}>{labelCode}</span>;
  return (
    <span className={cn("inline-flex flex-col", className)}>
      <span>{lpn}</span>
      <span className="text-ink-tertiary text-xs font-normal">{labelCode}</span>
    </span>
  );
}

/** Mã hiện cho một kiện khi chỉ có chỗ cho một mã (câu thông báo): LPN nếu có, không thì mã nhãn. */
export function parcelDisplayCode(parcel: {
  lpn?: string | null;
  labelCode: string;
  labelBarcode?: string | null;
}): string {
  return parcel.labelBarcode || parcel.lpn || parcel.labelCode;
}
