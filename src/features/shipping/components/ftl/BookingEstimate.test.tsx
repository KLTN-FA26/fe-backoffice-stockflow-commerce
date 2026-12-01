import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ADMIN_ROUTES, UI_LABELS } from "@/constants";

import { BookingEstimate } from "./BookingEstimate";

import type { CarrierEstimate } from "@/features/shipping/estimate-schemas";

const E = UI_LABELS.shipping.ftl.estimate;

const TABLE: CarrierEstimate = {
  takenAt: "2026-12-20T02:05:00Z",
  available: true,
  plannedVehicleTypeId: "vt-1t25",
  rows: [
    {
      vehicleTypeId: "vt-500",
      vehicleTypeCode: "PICKUP",
      vehicleTypeName: "Bán tải",
      serviceCode: "HAN-TRUCK-500",
      planned: false,
      totalPrice: 364000,
      distance: 9.5,
    },
    {
      vehicleTypeId: "vt-1t25",
      vehicleTypeCode: "TRUCK-1T25",
      vehicleTypeName: "Xe 1,25 tấn",
      serviceCode: "HAN-TRUCK-1000",
      planned: true,
      totalPrice: 464000,
      distance: 9.5,
    },
    {
      vehicleTypeId: "vt-2t5",
      vehicleTypeCode: "TRUCK-2T5",
      vehicleTypeName: "Xe 2,5 tấn",
      serviceCode: "HAN-TRUCK-2000",
      planned: false,
      refusalCode: "INVALID_PICKUP_AREA",
      refusal: "Kho xuất nằm ngoài khu vực hãng phục vụ. Quản lý kho kiểm lại điểm lấy hàng.",
    },
  ],
};

describe("BookingEstimate (kltn-docs 09 BR-30)", () => {
  it("dòng xe theo kế hoạch đứng đầu, đánh dấu 'Xe theo kế hoạch'; các dòng khác không chọn được", () => {
    render(<BookingEstimate estimate={TABLE} isLoading={false} loadPlanId="lp-1" />);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    // hàng tiêu đề, rồi dòng kế hoạch
    expect(rows[1]).toHaveAttribute("aria-current", "true");
    expect(within(rows[1]).getByText(E.planned)).toBeInTheDocument();
    expect(within(rows[1]).getByText("HAN-TRUCK-1000")).toBeInTheDocument();
    expect(screen.getAllByText(E.planned)).toHaveLength(1);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByText(`${E.takenAt("09:05 20/12")} · ${E.disclaimer}`)).toBeInTheDocument();
  });

  it("dòng hãng từ chối: 'Chưa có giá' và lý do tiếng Việt nói ai sửa", () => {
    render(<BookingEstimate estimate={TABLE} isLoading={false} loadPlanId="lp-1" />);
    expect(screen.getByText(E.noPrice)).toBeInTheDocument();
    expect(screen.getByText(/Quản lý kho kiểm lại điểm lấy hàng/)).toBeInTheDocument();
  });

  it("đổi loại xe: câu hướng dẫn và link về kế hoạch xếp xe", () => {
    render(<BookingEstimate estimate={TABLE} isLoading={false} loadPlanId="lp-1" />);
    expect(screen.getByText(E.changeVehicle, { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: E.openPlan })).toHaveAttribute(
      "href",
      ADMIN_ROUTES.loadPlans.detail("lp-1"),
    );
  });

  it("cả bảng không xem được: lý do của BE, không bảng, không thông báo lỗi kiểu alert", () => {
    render(
      <BookingEstimate
        estimate={{
          takenAt: "2026-12-20T02:05:00Z",
          available: false,
          reasonCode: "INVALID_LOCATION",
          reason: "Hãng không tìm thấy một địa chỉ lấy hoặc giao hàng trên bản đồ.",
          rows: [],
        }}
        isLoading={false}
        loadPlanId="lp-1"
      />,
    );
    expect(screen.getByText(E.unavailable)).toBeInTheDocument();
    expect(screen.getByText(/không tìm thấy một địa chỉ/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("không hỏi được (lỗi mạng): một dòng trung tính, vẫn tạo đơn được", () => {
    render(<BookingEstimate estimate={null} isLoading={false} loadPlanId={null} />);
    expect(screen.getByText(E.failed)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
