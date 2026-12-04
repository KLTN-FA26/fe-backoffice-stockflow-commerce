import { Notice } from "@/components/shared/Notice";
import { Button } from "@/components/ui/button";

/** Hợp đồng vừa được người khác lưu: thay đổi ở form chưa được lưu (WF-02 mục 7). */
export function ContractStaleNotice({ onReload }: { onReload: () => void }) {
  return (
    <Notice tone="warning" live>
      <span>
        Hợp đồng vừa được người khác lưu (bản mới). Thay đổi của bạn chưa được lưu.{" "}
        <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onReload}>
          Tải lại theo bản mới
        </Button>
      </span>
    </Notice>
  );
}
