import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { OptionCombobox } from "./OptionCombobox";

import type { ComboOption, OptionComboboxText } from "./OptionCombobox";

const PROVINCES: ComboOption[] = [
  { value: "1", label: "Thành phố Hà Nội", keywords: ["ha noi"] },
  { value: "79", label: "Thành phố Hồ Chí Minh", keywords: ["ho chi minh"] },
  { value: "74", label: "Tỉnh Bình Dương", keywords: ["binh duong"] },
  { value: "75", label: "Tỉnh Bình Phước", keywords: ["binh phuoc"] },
];

const TEXT: OptionComboboxText = {
  ariaLabel: "Tỉnh / thành phố",
  placeholder: "Chọn tỉnh / thành phố",
  search: "Gõ để tìm",
  loading: "Đang tải danh sách…",
  empty: "Không tìm thấy",
  failed: "Không tải được danh sách.",
  retry: "Thử lại",
};

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});

function renderBox(props: Partial<Parameters<typeof OptionCombobox>[0]> = {}) {
  render(
    <OptionCombobox
      id="province"
      text={TEXT}
      displayValue=""
      options={PROVINCES}
      onSelect={vi.fn()}
      {...props}
    />,
  );
  return screen.getByRole("combobox", { name: TEXT.ariaLabel });
}

describe("OptionCombobox — lọc ở client, chọn một", () => {
  it("gõ tắt 'hcm' → ra Thành phố Hồ Chí Minh; Enter chọn đúng giá trị", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const box = renderBox({ onSelect });
    await user.type(box, "hcm");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Thành phố Hồ Chí Minh",
    ]);
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("79");
  });

  it("gõ không dấu theo tên hoặc từ khoá: 'binh duong', 'ho chi minh'", async () => {
    const user = userEvent.setup();
    const box = renderBox();
    await user.type(box, "binh duong");
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Tỉnh Bình Dương");
    await user.clear(box);
    await user.type(box, "ho chi minh");
    expect(screen.getAllByRole("option")[0]).toHaveTextContent("Thành phố Hồ Chí Minh");
  });

  it("dòng hai tầng: tên rồi thông tin phụ, tìm được theo thông tin phụ", async () => {
    const user = userEvent.setup();
    const box = renderBox({
      options: [
        { value: "a1", label: "Chị Lan · 0912345678", detail: "1 Lê Duẩn, Phường Sài Gòn" },
      ],
    });
    await user.type(box, "le duan");
    expect(screen.getByRole("option")).toHaveTextContent("Chị Lan · 0912345678");
    expect(screen.getByRole("option")).toHaveTextContent("1 Lê Duẩn, Phường Sài Gòn");
  });

  it("tải lỗi → dòng 'Thử lại' trong danh sách gọi onRetry", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const box = renderBox({ options: [], failed: true, onRetry });
    await user.type(box, "a");
    await user.click(screen.getByRole("option", { name: `${TEXT.failed} ${TEXT.retry}` }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("onOpen chỉ gọi khi mở danh sách — nơi dùng tải danh sách lúc đó", async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const box = renderBox({ options: [], loading: true, onOpen });
    expect(onOpen).not.toHaveBeenCalled();
    await user.type(box, "h");
    expect(onOpen).toHaveBeenCalled();
    expect(screen.getByText(TEXT.loading)).toBeInTheDocument();
  });
});
