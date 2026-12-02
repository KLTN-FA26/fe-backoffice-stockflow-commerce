import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AnswerMarkdown } from "./AnswerMarkdown";

describe("AnswerMarkdown — markdown an toàn (kế hoạch v2 §1b)", () => {
  it("HTML thô hiện thành chữ, không thành thẻ", () => {
    const { container } = render(
      <AnswerMarkdown
        text={'Xem <img src="x" onerror="alert(1)"> và <b>đậm</b>'}
        unverified={[]}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(container).toHaveTextContent('<img src="x" onerror="alert(1)">');
    expect(container).toHaveTextContent("<b>đậm</b>");
  });

  it("link ngoài, javascript:, //host → chữ thường; /admin/ → link", () => {
    render(
      <AnswerMarkdown
        text={
          "[ngoài](https://evil.example) [js](javascript:alert(1)) [proto](//evil.example/x) [đơn](/admin/orders)"
        }
        unverified={[]}
      />,
    );
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("đơn");
    expect(links[0]).toHaveAttribute("href", "/admin/orders");
    expect(screen.getByText("ngoài").closest("a")).toBeNull();
    expect(screen.getByText("js").closest("a")).toBeNull();
  });

  it("mã đơn / mã thùng thành link tới màn tương ứng", () => {
    render(
      <AnswerMarkdown
        text="Đơn SO-20261117-000123 có thùng LPN-20261110-000001."
        unverified={[]}
      />,
    );
    expect(screen.getByRole("link", { name: "SO-20261117-000123" })).toHaveAttribute(
      "href",
      "/admin/orders?q=SO-20261117-000123",
    );
    expect(screen.getByRole("link", { name: "LPN-20261110-000001" })).toHaveAttribute(
      "href",
      "/admin/inventory/cartons?lpn=LPN-20261110-000001",
    );
  });

  it("mã / số chưa kiểm được tô nền, không thành link; mã trong code giữ nguyên", () => {
    const { container } = render(
      <AnswerMarkdown
        text={"Còn 250 thùng, đơn SO-1-2. `SO-20261117-000123`"}
        unverified={["250", "SO-1-2"]}
      />,
    );
    const marks = [...container.querySelectorAll("mark")].map((m) => m.textContent);
    expect(marks).toEqual(["250", "SO-1-2"]);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
