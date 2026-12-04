import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ASSISTANT_LABELS } from "@/constants/labels-assistant";

import { TooltipProvider } from "@/components/ui/tooltip";

import { DraftGenerateButton } from "./DraftGenerateButton";

const L = ASSISTANT_LABELS.draft;

function renderButton(props: { canGenerate?: boolean; disabledReason?: string }) {
  return render(
    <TooltipProvider delayDuration={0}>
      <DraftGenerateButton onGenerate={vi.fn()} isPending={false} label={L.generate} {...props} />
    </TooltipProvider>,
  );
}

describe("DraftGenerateButton", () => {
  it("503 ASSISTANT_UNAVAILABLE: nút khoá kèm tooltip 'Trợ lý đang tắt'", async () => {
    renderButton({ canGenerate: false, disabledReason: ASSISTANT_LABELS.disabledTooltip });
    expect(screen.getByRole("button", { name: L.generate })).toBeDisabled();
    await userEvent.tab();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(ASSISTANT_LABELS.disabledTooltip);
  });

  it("không có lý do: chỉ là nút, không tooltip", () => {
    renderButton({ canGenerate: true });
    expect(screen.getByRole("button", { name: L.generate })).toBeEnabled();
    expect(screen.queryByLabelText(ASSISTANT_LABELS.disabledTooltip)).toBeNull();
  });
});
