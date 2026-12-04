"use client";

import { Box } from "lucide-react";

import { BIN_PACKING_LABELS } from "@/constants";
import { useSuggestionPacking } from "@/features/putaway/queries";

import { BinPackingDialog } from "@/components/backoffice/bin-viewer/BinPackingDialog";
import { Button } from "@/components/ui/button";

/** Nút "Xem 3D" của một ô gợi ý — cao 44px trên màn cảm ứng như nút chọn bên cạnh. */
export function SuggestionPackingButton({
  locationCode,
  onOpen,
}: {
  locationCode: string;
  onOpen: (locationCode: string) => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      aria-label={BIN_PACKING_LABELS.openFor(locationCode)}
      onClick={() => onOpen(locationCode)}
      className="text-ink-secondary hover:text-ink-primary h-7 gap-1 rounded-[var(--r-sm)] px-2 text-xs pointer-coarse:h-11"
    >
      <Box className="text-dot-info size-3.5" aria-hidden />
      {BIN_PACKING_LABELS.open}
    </Button>
  );
}

/**
 * Xếp thử ô gợi ý với thùng của nhiệm vụ (owner 2026-12-04): BE trả cách xếp và kết luận từ cùng dữ liệu đã xếp hạng
 * gợi ý — thùng sắp cất tô màu riêng, không lọt thì nêu lý do.
 */
export function SuggestionPackingDialog({
  taskId,
  locationCode,
  onClose,
}: {
  taskId: string;
  locationCode: string;
  onClose: () => void;
}) {
  const query = useSuggestionPacking(taskId, locationCode);
  return <BinPackingDialog locationCode={locationCode} query={query} onClose={onClose} />;
}
