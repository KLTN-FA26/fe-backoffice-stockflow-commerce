import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PUTAWAY_DETAIL_LABELS, PUTAWAY_TRIP_LABELS } from "@/constants";

import { PutawayProfile } from "../components/detail/PutawayInfoSection";
import { TripInfoSection } from "../components/trip/TripInfoSection";
import { task } from "./fixtures";
import { trip } from "./trip-fixtures";

/** Bước đang ở của vòng đời (`aria-current="step"`); qua hết các bước thì không có. */
const currentStep = (label: string) =>
  within(screen.getByRole("list", { name: label }))
    .queryAllByRole("listitem")
    .find((item) => item.getAttribute("aria-current") === "step")?.textContent ?? null;
const steps = (label: string) =>
  within(screen.getByRole("list", { name: label }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("PutawayProfile — object page ERP (B10–B11, docs 05 §5)", () => {
  it("tên đầu trang là LPN; chờ cất → hai bước (Chờ cất → Đã cất), bước đầu là bước hiện tại", () => {
    render(<PutawayProfile task={task({ lpn: "LPN-1", status: "PENDING" })} />);
    expect(screen.getByRole("heading", { level: 1, name: "LPN-1" })).toBeInTheDocument();
    expect(steps(PUTAWAY_DETAIL_LABELS.lifecycle)).toHaveLength(2);
    expect(currentStep(PUTAWAY_DETAIL_LABELS.lifecycle)).not.toBeNull();
  });

  it("trạng thái cũ IN_PROGRESS → thêm bước giữa, là bước hiện tại", () => {
    render(<PutawayProfile task={task({ status: "IN_PROGRESS" })} />);
    expect(steps(PUTAWAY_DETAIL_LABELS.lifecycle)).toHaveLength(3);
    expect(currentStep(PUTAWAY_DETAIL_LABELS.lifecycle)).not.toBeNull();
  });

  it("đã cất → qua hết các bước, không còn bước hiện tại", () => {
    render(<PutawayProfile task={task({ status: "DONE" })} />);
    expect(currentStep(PUTAWAY_DETAIL_LABELS.lifecycle)).toBeNull();
  });

  it("huỷ → nhánh riêng hai bước (Chờ cất → Huỷ)", () => {
    render(<PutawayProfile task={task({ status: "CANCELLED" })} />);
    expect(steps(PUTAWAY_DETAIL_LABELS.lifecycle)).toHaveLength(2);
  });
});

describe("TripInfoSection — object page ERP (B10–B11, docs 05 §4.5)", () => {
  it("chuyến đang đi → ba bước, có bước hiện tại; tên người cất ở khung hồ sơ", () => {
    render(<TripInfoSection trip={trip({ status: "IN_PROGRESS", operatorName: "Lý Văn Tâm" })} />);
    expect(steps(PUTAWAY_TRIP_LABELS.lifecycle)).toHaveLength(3);
    expect(currentStep(PUTAWAY_TRIP_LABELS.lifecycle)).not.toBeNull();
    expect(screen.getAllByText("Lý Văn Tâm").length).toBeGreaterThan(0);
  });

  it("đóng sớm (CLOSED) → nhánh riêng hai bước, đã qua hết", () => {
    render(<TripInfoSection trip={trip({ status: "CLOSED" })} />);
    expect(steps(PUTAWAY_TRIP_LABELS.lifecycle)).toHaveLength(2);
    expect(currentStep(PUTAWAY_TRIP_LABELS.lifecycle)).toBeNull();
  });
});
