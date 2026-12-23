import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";
import { PRODUCTION_PLATE_LABELS as P } from "@/constants/labels-plate-set";
import { PLATE_ACTION_LABELS } from "@/constants/labels-quote-costing";

import {
  bePage,
  PRODUCTION_ACTORS,
  producerDto,
  productionOrder,
} from "../__fixtures__/production-order";
import { ProductionOrderEditDialog } from "../components/edit/ProductionOrderEditDialog";
import { productionOrderDto } from "../schemas";
import { editBodyOf, editValuesOf, plateChoiceOffered } from "../selectors";

import { pickOption } from "@/test/ui-actions";

import type { ProductionOrder } from "../types";

const PLATE = {
  setId: "77777777-0000-4000-8000-000000000001",
  status: "IN_USE" as const,
  expired: false,
  holderName: "In bao bì Long An",
  keepUntil: "2027-09-02",
};

/** Dòng 1 in bằng khuôn đang giữ ở nhà in khác; dòng 2 chưa có khuôn. */
const withPlates = (): ProductionOrder => {
  const order = productionOrder();
  const [first, second] = order.lines;
  if (!first || !second) throw new Error("fixture");
  return { ...order, lines: [{ ...first, plate: PLATE, plateHolderDiffers: true }, second] };
};

afterEach(() => vi.restoreAllMocks());

describe("khuôn trên dòng Đơn sản xuất (BE lines[].plate, plateHolderDiffers, plateAction)", () => {
  it("parse dòng có / không có khuôn", () => {
    const parsed = productionOrderDto.parse(withPlates());
    expect(parsed.lines[0]?.plate?.holderName).toBe("In bao bì Long An");
    expect(parsed.lines[1]?.plate).toBeUndefined();
  });

  it("chỉ hỏi khi khuôn đang dùng ở nhà in khác", () => {
    expect(plateChoiceOffered({ plate: PLATE, plateHolderDiffers: true })).toBe(true);
    expect(
      plateChoiceOffered({ plate: { ...PLATE, status: "NOT_MADE" }, plateHolderDiffers: true }),
    ).toBe(false);
    expect(plateChoiceOffered({ plate: PLATE, plateHolderDiffers: false })).toBe(false);
  });

  it("làm khuôn mới gửi plateAction, không gửi tiền; đổi xưởng in thì không gửi", () => {
    const order = withPlates();
    const values = editValuesOf(order);
    const line = values.lines[0];
    if (!line) throw new Error("fixture");
    values.lines[0] = { ...line, plateAction: "NEW_AT_PRODUCER" };
    expect(editBodyOf(order, values).lines).toStrictEqual([
      {
        orderLineId: "ol-1",
        cartons: 10,
        packingRequirements: undefined,
        plateAction: "NEW_AT_PRODUCER",
      },
    ]);
    expect(editBodyOf(order, { ...values, producerId: "other" }).lines).toEqual([]);
  });

  it("form sửa nháp: chọn làm khuôn mới, không hỏi tiền → PUT kèm khuôn", async () => {
    const user = userEvent.setup();
    const order = withPlates();
    const { put } = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
      get: { "/producers": () => bePage([producerDto]) },
      put: { [`/production-orders/${order.id}`]: () => order },
    });
    renderProductionScreen(<ProductionOrderEditDialog order={order} onClose={vi.fn()} />);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(P.holderDiffers)).toBeInTheDocument();
    await pickOption(user, `${P.choice} CUS-TEE-001`, PLATE_ACTION_LABELS.NEW_AT_PRODUCER);
    expect(within(dialog).getByText(P.companyBorne)).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox", { name: /chi phí/i })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: PRODUCTION_LABELS.edit.submit }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        `/production-orders/${order.id}`,
        expect.objectContaining({
          lines: [expect.objectContaining({ orderLineId: "ol-1", plateAction: "NEW_AT_PRODUCER" })],
        }),
      ),
    );
    expect(JSON.stringify(put.mock.calls)).not.toContain("plateCost");
  });
  it("the plate action reads as making new plates, not as a refresh", () => {
    expect(PLATE_ACTION_LABELS.NEW_AT_PRODUCER).toBe("Làm khuôn mới");
  });

  it("another producer drops the new-plates pick: the BE picks the plates again there", async () => {
    const user = userEvent.setup();
    const order = withPlates();
    const other = {
      ...producerDto,
      id: "99999999-0000-4000-8000-000000000009",
      code: "IN-KHAC",
      name: "In Khác",
    };
    const { put } = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
      get: { "/producers": () => bePage([producerDto, other]) },
      put: { [`/production-orders/${order.id}`]: () => order },
    });
    renderProductionScreen(<ProductionOrderEditDialog order={order} onClose={vi.fn()} />);
    const dialog = await screen.findByRole("dialog");
    await pickOption(user, `${P.choice} CUS-TEE-001`, PLATE_ACTION_LABELS.NEW_AT_PRODUCER);
    await pickOption(user, new RegExp(`^${PRODUCTION_LABELS.edit.producer}`), "IN-KHAC · In Khác");
    expect(within(dialog).queryByText(P.companyBorne)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: PRODUCTION_LABELS.edit.submit }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        `/production-orders/${order.id}`,
        expect.objectContaining({ producerId: other.id, lines: [] }),
      ),
    );
  });
});
