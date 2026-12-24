import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { plateWorkSchema } from "@/lib/domain/plate-work";

import { PlateWork } from "./PlateWork";

const work = (over: Record<string, unknown>) =>
  plateWorkSchema.parse({
    decision: "REQUIRED",
    reason: "FIRST_MAKING",
    totalPlates: 3,
    makings: [
      {
        plateSetId: "77777777-0000-4000-8000-000000000001",
        cause: "NEW_DESIGN",
        plateCount: 3,
        unitPrice: 500_000,
        amount: 1_500_000,
      },
    ],
    ...over,
  });

describe("PlateWork", () => {
  it("không có phần việc: không vẽ gì", () => {
    const { container, rerender } = render(<PlateWork work={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<PlateWork work={undefined} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("một lần làm, một dòng; không nhắc lại lý do", () => {
    render(<PlateWork work={work({})} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Làm mới 3 bản × 500.000 ₫")).toBeInTheDocument();
  });

  it("dùng lại: kèm ngày lưu khuôn", () => {
    render(
      <PlateWork
        work={work({
          decision: "REFUSED",
          reason: "USABLE_SET",
          makings: [],
          keepUntil: "2027-06-30",
        })}
      />,
    );
    expect(screen.getByText("Dùng lại 3 bản")).toBeInTheDocument();
    expect(screen.getByText(/^Lưu khuôn đến .*2027/)).toBeInTheDocument();
  });

  it("khuôn đã làm mà chưa thu tiền: nói thêm điều đó", () => {
    render(<PlateWork work={work({ reason: "UNPAID_MAKING" })} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});
