/** Đổi xưởng của đơn nháp (ADR-0023; BE `PUT /production-orders/{id}`, `workshopId` vắng = giữ nguyên). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS, WORKSHOP_PERMISSIONS } from "@/constants";
import { WORKSHOP_CHOICE_LABELS } from "@/constants/labels-workshop";
import { apiError } from "@/test/api-screen";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { pickOption } from "@/test/ui-actions";

import {
  OTHER_WORKSHOP_ID,
  otherWorkshopDto,
  PRODUCTION_ACTORS,
  productionOrder,
  workshopDto,
} from "../__fixtures__/production-order";
import { ProductionOrderEditDialog } from "../components/edit/ProductionOrderEditDialog";

const E = PRODUCTION_LABELS.edit;
const order = productionOrder();
const URL = `/production-orders/${order.id}`;
const WORKSHOP = new RegExp(`^${E.workshop}`);

async function open(
  workshops: unknown[] | (() => unknown),
  { permissions = PRODUCTION_ACTORS.coordinator, save = () => order as unknown } = {},
) {
  const user = userEvent.setup();
  const spies = mockProductionApi(permissions, {
    get: { "/workshops": typeof workshops === "function" ? workshops : () => workshops },
    put: { [URL]: save },
  });
  renderProductionScreen(<ProductionOrderEditDialog order={order} onClose={vi.fn()} />);
  const dialog = await screen.findByRole("dialog");
  return { user, dialog, ...spies };
}

const submit = (dialog: HTMLElement) => within(dialog).getByRole("button", { name: E.submit });

afterEach(() => vi.restoreAllMocks());

describe("đổi xưởng ở form sửa nháp", () => {
  it("kho một xưởng → chỉ hiện tên, PUT không có workshopId", async () => {
    const { user, dialog, put, get } = await open([
      workshopDto(),
      // Xưởng của kho khác, và xưởng cùng kho đã ngừng dùng: không phải lựa chọn
      otherWorkshopDto({ warehouseId: "wh-khac" }),
      otherWorkshopDto({ id: "ngung", status: "INACTIVE" }),
    ]);
    await waitFor(() => expect(get.mock.calls.some(([url]) => url === "/workshops")).toBe(true));
    expect(within(dialog).getByText("Xưởng In Minh Phát")).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox", { name: WORKSHOP })).not.toBeInTheDocument();
    await user.click(submit(dialog));
    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0]?.[1]).not.toHaveProperty("workshopId", expect.anything());
  });

  it("kho nhiều xưởng → chọn xưởng khác, thấy cách in, PUT có workshopId", async () => {
    const { user, dialog, put } = await open([workshopDto(), otherWorkshopDto()]);
    await within(dialog).findByRole("combobox", { name: WORKSHOP });
    await pickOption(user, WORKSHOP, "Xưởng Offset Tân Phú");
    expect(within(dialog).getByText(E.workshopMethods("Offset"))).toBeInTheDocument();
    await user.click(submit(dialog));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        URL,
        expect.objectContaining({ workshopId: OTHER_WORKSHOP_ID }),
      ),
    );
  });

  it("không đọc được danh sách xưởng → chỉ hiện tên, không gọi API", async () => {
    const { dialog, get } = await open([], {
      permissions: PRODUCTION_ACTORS.coordinator.filter((p) => p !== WORKSHOP_PERMISSIONS.read),
    });
    expect(within(dialog).getByText("Xưởng In Minh Phát")).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === "/workshops")).toBe(false);
  });

  it("danh sách xưởng tải lỗi → vẫn hiện tên xưởng, nói rõ; tải lại thì chọn được", async () => {
    let fail = true;
    const { user, dialog } = await open(() => {
      if (fail) throw apiError(503, "BACKEND_UNAVAILABLE");
      return [workshopDto(), otherWorkshopDto()];
    });
    expect(
      await within(dialog).findByText(new RegExp(WORKSHOP_CHOICE_LABELS.loadFailed)),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Xưởng In Minh Phát")).toBeInTheDocument();
    fail = false;
    await user.click(within(dialog).getByRole("button", { name: WORKSHOP_CHOICE_LABELS.retry }));
    expect(await within(dialog).findByRole("combobox", { name: WORKSHOP })).toBeInTheDocument();
  });

  it("409 WORKSHOP_CANNOT_PRINT khi lưu → câu của BE", async () => {
    const message = "Xưởng Offset Tân Phú không in được CUS-TEE-001 (Flexo).";
    const { user, dialog } = await open([workshopDto(), otherWorkshopDto()], {
      save: () => {
        throw apiError(409, "WORKSHOP_CANNOT_PRINT", undefined, message);
      },
    });
    await within(dialog).findByRole("combobox", { name: WORKSHOP });
    await pickOption(user, WORKSHOP, "Xưởng Offset Tân Phú");
    await user.click(submit(dialog));
    expect(await within(dialog).findByText(message)).toBeInTheDocument();
  });
});
