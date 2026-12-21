import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { StatusDot } from "./StatusDot";

afterEach(cleanup);

describe("StatusDot label by domain", () => {
  it("stock REJECTED uses the Inventory label, not the supplier one", () => {
    render(<StatusDot domain="stock" status="REJECTED" />);
    expect(screen.getByText("Từ chối")).toBeInTheDocument();
    expect(screen.queryByText("NCC từ chối")).not.toBeInTheDocument();
    // No tooltip: the label is whole, and the code behind it is English
    expect(screen.getByText("Từ chối").closest("[title]")).toBeNull();
  });

  it("po REJECTED keeps the global supplier-response label", () => {
    render(<StatusDot domain="po" status="REJECTED" />);
    expect(screen.getByText("NCC từ chối")).toBeInTheDocument();
  });

  it("shows an unmapped status verbatim", () => {
    render(<StatusDot domain="stock" status="FUTURE_STATUS" />);
    expect(screen.getByText("FUTURE_STATUS")).toBeInTheDocument();
  });

  it("pill variant: the same tone's soft background, the label unchanged", () => {
    render(<StatusDot domain="order" status="Overdue" label="Quá hạn" variant="pill" />);
    expect(screen.getByText("Quá hạn").className).toMatch(/bg-danger\/10/);
    expect(screen.queryByTitle(/Overdue/)).toBeNull();
  });

  it("a borrowed tone key: the label only, no tooltip", () => {
    render(<StatusDot domain="order" status="IN_PROGRESS" label="Đã chuyển duyệt kỹ thuật" />);
    expect(screen.getByText("Đã chuyển duyệt kỹ thuật").closest("[title]")).toBeNull();
    expect(screen.queryByTitle(/IN_PROGRESS/)).not.toBeInTheDocument();
  });
});
