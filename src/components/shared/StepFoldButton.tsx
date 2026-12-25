import { PROGRESS_STEP_LABELS } from "@/constants/labels-progress";
import { Button } from "@/components/ui/button";

/** Nút cuối thanh bước đang gập: "+6 bước" mở hết, "Thu gọn" gập lại. */
export function StepFoldButton({
  hidden,
  open,
  onToggle,
}: {
  /** Số bước đang gập. */
  hidden: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      aria-expanded={open}
      className="text-ink-secondary hover:text-ink-primary h-auto shrink-0 p-0 text-[0.8125rem] font-normal"
      onClick={onToggle}
    >
      {open ? PROGRESS_STEP_LABELS.foldSteps : PROGRESS_STEP_LABELS.moreSteps(hidden)}
    </Button>
  );
}
