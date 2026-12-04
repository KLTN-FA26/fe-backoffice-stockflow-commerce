"use client";

import { ASSISTANT_LIST_LABELS as L } from "@/constants/labels-assistant-lists";

import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

/** Thân bảng rỗng, không khung (backoffice-erp-ui A7) — header vẫn còn để bỏ lọc ở cột. */
const IN_TABLE = "rounded-none border-0 bg-transparent whitespace-normal py-8";

/** Chưa có dữ liệu: BE trả danh sách rỗng. Khác hẳn "lọc không ra" (api-conventions §8). */
export function AssistantListNoData({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return <EmptyState className={IN_TABLE} title={title} description={description} />;
}

/** Lọc không ra: có dữ liệu nhưng bộ lọc loại hết — kèm "Bỏ bộ lọc". */
export function AssistantListNoMatch({ onClearFilters }: { onClearFilters: () => void }) {
  return (
    <EmptyState
      className={IN_TABLE}
      title={L.filteredTitle}
      description={L.filteredDescription}
      action={
        <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
          {L.clearFilters}
        </Button>
      }
    />
  );
}
