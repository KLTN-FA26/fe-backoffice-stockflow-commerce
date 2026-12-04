import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { draftFixture } from "../__fixtures__/contract";
import { renderAssistant } from "../__fixtures__/render";
import { draftDto } from "../schemas";
import { DraftDialog } from "./DraftDialog";

import type { DraftDialogProps } from "./DraftDialog";

const draft = draftDto.parse(draftFixture);

function setup(props: Partial<DraftDialogProps> = {}) {
  const onGenerate = vi.fn();
  renderAssistant(
    <DraftDialog
      open
      onOpenChange={vi.fn()}
      title="Soạn nhắc nợ"
      description="Đợt 2"
      draft={draft}
      isPending={false}
      error={null}
      onGenerate={onGenerate}
      {...props}
    />,
  );
  return { onGenerate };
}

describe("DraftDialog", () => {
  it("ghi rõ là nháp, ô sửa được, không có nút gửi", async () => {
    setup();
    expect(screen.getByText("Bản nháp của trợ lý — kiểm trước khi gửi")).toBeInTheDocument();
    const box = screen.getByLabelText("Nội dung nháp");
    await userEvent.type(box, " Thêm");
    expect(box).toHaveValue(`${draft.text} Thêm`);
    expect(screen.queryByRole("button", { name: /gửi/i })).not.toBeInTheDocument();
  });

  it("mã chưa kiểm được liệt kê; nguồn có href /admin thành link, href null thành chữ", () => {
    setup();
    expect(screen.getByRole("list", { name: /chưa kiểm được/ })).toHaveTextContent("SO-99999");
    expect(screen.getByRole("link", { name: "Đợt 2" })).toHaveAttribute(
      "href",
      draft.sources[1]?.href ?? "",
    );
    expect(screen.queryByRole("link", { name: "HD-20261117-000123-1" })).not.toBeInTheDocument();
    expect(screen.getByText("HD-20261117-000123-1")).toBeInTheDocument();
  });

  it("Soạn lại gọi một lệnh mới", async () => {
    const { onGenerate } = setup();
    await userEvent.click(screen.getByRole("button", { name: /Soạn lại/ }));
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });

  it("đang soạn: nút khoá", () => {
    setup({ draft: null, isPending: true });
    expect(screen.getByRole("button", { name: /Đang soạn/ })).toBeDisabled();
  });

  it("lỗi hiện trong hộp", () => {
    setup({ draft: null, error: "Trợ lý đang tắt hoặc tạm không trả lời được. Thử lại sau." });
    expect(screen.getByRole("alert")).toHaveTextContent("Trợ lý đang tắt");
  });
});
