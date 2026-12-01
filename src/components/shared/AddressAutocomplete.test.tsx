import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import "@/test/jsdom-popover";

import { ADDRESS_SUGGESTION_LABELS as L } from "@/constants";

import { AddressAutocomplete, AddressLocationStatus } from "./AddressAutocomplete";

import type { AddressSuggestionOption } from "./AddressAutocomplete";

const SUGGESTIONS: AddressSuggestionOption[] = [
  { placeId: "p1/a==", description: "KCN Quang Minh, Mê Linh, Hà Nội" },
  { placeId: "p2", description: "36 Đường Trần Duy Hưng, Yên Hòa, Hà Nội" },
];

/** Ô như một form giữ: gõ = đổi chữ + bỏ toạ độ (18 BR-13); chọn = chữ gợi ý + có toạ độ. */
function Harness({
  suggestions = SUGGESTIONS,
  onPick = () => {},
}: {
  suggestions?: AddressSuggestionOption[];
  onPick?: (s: AddressSuggestionOption) => void;
}) {
  const [text, setText] = useState("");
  const [located, setLocated] = useState(false);
  return (
    <AddressAutocomplete
      ariaLabel="Địa chỉ"
      value={text}
      located={located}
      suggestions={text.length >= 3 ? suggestions : []}
      onChange={(next) => {
        setText(next);
        setLocated(false);
      }}
      onPick={(picked) => {
        setText(picked.description);
        setLocated(true);
        onPick(picked);
      }}
    />
  );
}

describe("AddressAutocomplete (kltn-docs 18 BR-13)", () => {
  it("chữ gõ là giá trị: gõ tay, không gợi ý thì như ô nhập thường, dòng trạng thái 'Chưa xác định'", async () => {
    const user = userEvent.setup();
    render(<Harness suggestions={[]} />);
    const box = screen.getByRole("combobox", { name: "Địa chỉ" });

    await user.type(box, "Lô CN3 KCN Quang Minh");

    expect(box).toHaveValue("Lô CN3 KCN Quang Minh");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText(L.notLocated)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("↓ + Enter chọn gợi ý: ô nhận chữ gợi ý, trạng thái 'Đã xác định'; gõ thêm thì về 'Chưa xác định'", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    const box = screen.getByRole("combobox", { name: "Địa chỉ" });

    await user.type(box, "KCN");
    expect(screen.getByRole("option", { name: SUGGESTIONS[1].description })).toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(box).toHaveValue(onPick.mock.calls[0][0].description);
    expect(screen.getByText(L.located)).toBeInTheDocument();

    await user.type(box, " lô 3");
    expect(box).toHaveValue(`${onPick.mock.calls[0][0].description} lô 3`);
    expect(screen.getByText(L.notLocated)).toBeInTheDocument();
  });

  it("gõ thêm vào chữ đang có không cắt phần trước (khác ô chọn), Esc đóng danh sách", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const box = screen.getByRole("combobox", { name: "Địa chỉ" });

    await user.type(box, "36 Trần");
    await user.keyboard("{Escape}");
    expect(box).toHaveAttribute("aria-expanded", "false");
    await user.type(box, " Duy Hưng");
    expect(box).toHaveValue("36 Trần Duy Hưng");
  });

  it("dòng trạng thái là mô tả của ô, kể cả khi nhãn có dấu cách; hai ô không trùng id", () => {
    render(
      <>
        <Harness />
        <AddressAutocomplete
          ariaLabel="Địa chỉ lấy hàng"
          value=""
          located
          suggestions={[]}
          onChange={() => {}}
          onPick={() => {}}
        />
      </>,
    );
    const first = screen.getByRole("combobox", { name: "Địa chỉ" });
    const second = screen.getByRole("combobox", { name: "Địa chỉ lấy hàng" });

    expect(first).toHaveAccessibleDescription(L.notLocated);
    expect(second).toHaveAccessibleDescription(L.located);
    expect(first.getAttribute("aria-describedby")).not.toBe(
      second.getAttribute("aria-describedby"),
    );
  });

  it("AddressLocationStatus: chữ theo có / không toạ độ", () => {
    const { rerender } = render(<AddressLocationStatus located={false} />);
    expect(screen.getByText(L.notLocated)).toBeInTheDocument();
    rerender(<AddressLocationStatus located />);
    expect(screen.getByText(L.located)).toBeInTheDocument();
  });
});
