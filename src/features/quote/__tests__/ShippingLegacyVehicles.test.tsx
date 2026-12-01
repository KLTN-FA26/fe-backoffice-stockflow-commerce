/**
 * Vehicles of a shipping snapshot sent before the budget (HOP-DONG-API-2 §C5; QUYET-DINH B9): still shown on old quotes,
 * with the cheapest complete option marked, and a type not planned in time carrying no figure.
 */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { ShippingVehiclesResult } from "../components/shipping-estimate/ShippingVehiclesResult";
import { vehicleOptionSchema } from "../shipping-estimate-schemas";

const option = (name: string, vehicles: number, fill: number, price: number | null) => ({
  vehicleTypeId: `vt-${name}`,
  code: name,
  name,
  vehicles,
  lastVehicleFillPercent: fill,
  unplacedCartons: 0,
  rentalPrice: price,
  currency: price === null ? null : "VND",
  budgetExhausted: false,
  timedOut: false,
});
/** A type the BE did not plan in time: nothing placed, every carton unplaced, cut off (BE `option(type, null, …)`). */
const timedOut = (name: string, cartons: number, price: number | null) => ({
  ...option(name, 0, 0, price),
  unplacedCartons: cartons,
  budgetExhausted: true,
  timedOut: true,
});
describe("Phương án xe rẻ nhất (QUYET-DINH B9): doanh nghiệp tự chọn xe nên thấy chi phí thấp nhất", () => {
  const SUGGESTED = "Đề xuất - chi phí thấp nhất";
  const incomplete = (
    name: string,
    price: number,
    change: { unplacedCartons?: number; budgetExhausted?: boolean },
  ) => ({ ...option(name, 1, 100, price), ...change });

  it("mỗi phương án có tổng chi phí = số xe × giá thuê; phương án hoàn chỉnh có giá rẻ nhất được đánh dấu đề xuất, kể cả khi không đứng đầu", () => {
    render(
      <ShippingVehiclesResult
        plannedDeliveryBatches={1}
        perBatch={null}
        whole={[
          // An estimate stored before the cheapest-first rule keeps its old order: the cheapest is not first.
          option("Xe tải 1,25 tấn", 3, 60, 1_000_000),
          option("Xe tải 8 tấn", 1, 80, 2_500_000),
          option("Container 40HC", 1, 30, null),
          incomplete("Xe bán tải", 100_000, { unplacedCartons: 2 }),
          incomplete("Xe tải 2,5 tấn", 200_000, { budgetExhausted: true, unplacedCartons: 1 }),
        ]}
      />,
    );
    const table = screen.getByRole("table", { name: "Cả đơn — ước lượng" });
    expect(
      within(table).getByRole("columnheader", { name: "Tổng chi phí tham khảo" }),
    ).toBeInTheDocument();
    const cheapest = within(table).getByRole("row", { name: /Xe tải 8 tấn/ });
    expect(cheapest).toHaveTextContent(SUGGESTED);
    expect(cheapest).toHaveTextContent("2.500.000");
    const three = within(table).getByRole("row", { name: /Xe tải 1,25 tấn/ });
    expect(three).toHaveTextContent("3.000.000");
    expect(three).not.toHaveTextContent(SUGGESTED);
    expect(within(table).getAllByText(SUGGESTED)).toHaveLength(1);
    const noPrice = within(table).getByRole("row", { name: /Container 40HC/ });
    expect(within(noPrice).getAllByRole("cell").at(-1)).toHaveTextContent("—");
    expect(within(table).getByRole("row", { name: /Xe bán tải/ })).not.toHaveTextContent(SUGGESTED);
    expect(within(table).getByRole("row", { name: /Xe tải 2,5 tấn/ })).not.toHaveTextContent(
      SUGGESTED,
    );
  });

  it("phương án thiếu thùng, loại xe không tính kịp hoặc không có giá không bao giờ là đề xuất — không phương án nào đủ điều kiện thì không đánh dấu", () => {
    render(
      <ShippingVehiclesResult
        plannedDeliveryBatches={1}
        perBatch={null}
        whole={[
          incomplete("Xe bán tải", 100_000, { unplacedCartons: 1 }),
          timedOut("Xe tải 2,5 tấn", 60, 200_000),
          option("Container 40HC", 1, 30, null),
        ]}
      />,
    );
    expect(screen.getByRole("table", { name: "Cả đơn — ước lượng" })).toBeVisible();
    expect(screen.queryByText(SUGGESTED)).toBeNull();
  });

  it("khối mỗi đợt có đề xuất riêng, tính từ các phương án của chính đợt đó", () => {
    render(
      <ShippingVehiclesResult
        plannedDeliveryBatches={3}
        whole={[
          option("Xe tải 8 tấn", 2, 80, 2_500_000),
          option("Xe tải 2,5 tấn", 5, 90, 1_200_000),
        ]}
        perBatch={[
          option("Xe tải 8 tấn", 1, 30, 2_500_000),
          option("Xe tải 2,5 tấn", 2, 60, 1_200_000),
        ]}
      />,
    );
    const whole = screen.getByRole("table", { name: "Cả đơn — ước lượng" });
    expect(within(whole).getByRole("row", { name: /Xe tải 8 tấn/ })).toHaveTextContent(SUGGESTED);
    const perBatch = within(
      screen.getByRole("region", { name: "Mỗi đợt (chia đều) — ước lượng" }),
    ).getByRole("table");
    const batchRow = within(perBatch).getByRole("row", { name: /Xe tải 2,5 tấn/ });
    expect(batchRow).toHaveTextContent(SUGGESTED);
    expect(batchRow).toHaveTextContent("2.400.000");
    expect(within(perBatch).getByRole("row", { name: /Xe tải 8 tấn/ })).not.toHaveTextContent(
      SUGGESTED,
    );
  });
});

describe("SE2 sau vòng sửa 1 của BE (BE-2 review): loại xe không tính kịp", () => {
  const SUGGESTED = "Đề xuất - chi phí thấp nhất";
  const TIMED_OUT = "Hết thời gian tính, thử lại";

  it("loại xe không tính kịp (timedOut) → 'Hết thời gian tính, thử lại' thay cho số; hết ngân sách mà xếp đủ thùng vẫn là phương án hoàn chỉnh, được đề xuất", () => {
    // Parsed as the screen parses SE2: the schema must keep `timedOut`.
    const whole = z.array(vehicleOptionSchema).parse([
      // BE order: cheapest complete first (a complete option may have run out of its search budget).
      { ...option("Xe tải 2,5 tấn", 2, 90, 900_000), budgetExhausted: true },
      option("Xe tải 8 tấn", 1, 40, 2_500_000),
      timedOut("Xe bán tải", 60, 100_000),
    ]);
    render(<ShippingVehiclesResult plannedDeliveryBatches={1} perBatch={null} whole={whole} />);
    const table = screen.getByRole("table", { name: "Cả đơn — ước lượng" });
    const complete = within(table).getByRole("row", { name: /Xe tải 2,5 tấn/ });
    expect(complete).toHaveTextContent(SUGGESTED);
    expect(complete).toHaveTextContent("hết thời gian tính, có thể dư xe");
    expect(within(table).getAllByText(SUGGESTED)).toHaveLength(1);
    const late = within(table).getByRole("row", { name: /Xe bán tải/ });
    expect(late).toHaveTextContent(TIMED_OUT);
    expect(late).not.toHaveTextContent("%");
    expect(late).not.toHaveTextContent("100.000");
    expect(late).not.toHaveTextContent("chưa xếp được");
  });
});
