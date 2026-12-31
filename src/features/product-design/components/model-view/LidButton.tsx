import { Package, PackageOpen } from "lucide-react";

import { MODEL3D_VIEW_LABELS as LABELS } from "@/constants/labels-model3d";

import { Button } from "@/components/ui/button";

/** Turns up the lid of a box whose file has one, and closes it again. */
export function LidButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const Icon = open ? Package : PackageOpen;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="bg-bg-surface/90 backdrop-blur-sm"
      onClick={onToggle}
    >
      <Icon aria-hidden className="size-3.5" />
      {open ? LABELS.lidClose : LABELS.lidOpen}
    </Button>
  );
}
