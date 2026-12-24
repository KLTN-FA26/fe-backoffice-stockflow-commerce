import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CodeText } from "./CodeText";

describe("CodeText — câu có lẫn mã", () => {
  it("chỉ phần mã dùng phông mono, chữ quanh nó giữ nguyên", () => {
    const { container } = render(
      <p>
        <CodeText>Lô PRD-20261203-9109</CodeText>
      </p>,
    );
    expect(container).toHaveTextContent("Lô PRD-20261203-9109");
    expect(screen.getByText("PRD-20261203-9109")).toHaveClass("font-mono");
    expect(screen.getByText("Lô")).not.toHaveClass("font-mono");
  });

  it("nhiều mã trong một câu, và câu không có mã", () => {
    const { container } = render(
      <p>
        <CodeText>Đợt 2 · SO-20261101-910012 · HD-20261101-910012-1</CodeText>
      </p>,
    );
    expect(container.querySelectorAll(".font-mono")).toHaveLength(2);
    const { container: plain } = render(
      <p>
        <CodeText>Xưởng in Kho Đồng Nai</CodeText>
      </p>,
    );
    expect(plain.querySelector(".font-mono")).toBeNull();
    expect(plain).toHaveTextContent("Xưởng in Kho Đồng Nai");
  });

  it("biển số xe không phải mã: không cắt đôi, không đổi phông", () => {
    render(
      <p>
        <CodeText>Đã bàn giao 2 thùng lên xe 51C-628.14</CodeText>
      </p>,
    );
    expect(screen.getByText("Đã bàn giao 2 thùng lên xe 51C-628.14")).toBeInTheDocument();
  });
});
