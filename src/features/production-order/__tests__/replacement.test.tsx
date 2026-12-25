/** Lập đơn bù cho thùng ghi hỏng (docs 17 §4.13; BE `GET /{id}/write-offs`, `POST /{id}/replacements`). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";
import { WORKSHOP_CHOICE_LABELS as W } from "@/constants/labels-workshop";
import { apiError } from "@/test/api-screen";
import { mockProductionApi, renderProductionScreen, routerPush } from "@/test/production-screen";

import {
  bePage,
  COORDINATOR_ID,
  OTHER_WORKSHOP_ID,
  PRODUCTION_ACTORS,
  productionOrder,
  workshopOption,
  workshopOptionLine,
  writeOff,
} from "../__fixtures__/production-order";
import { sampleRounds } from "../__fixtures__/sample-rounds";
import { ProductionOrderDetail } from "../components/ProductionOrderDetail";

import type { PermissionCode } from "@/lib/auth";

const L = PRODUCTION_LABELS.writeOff;
const base = productionOrder();
const URL = `/production-orders/${base.id}`;
const received = productionOrder({
  status: "RECEIVED",
  sentAt: "2026-11-20T03:00:00Z",
  lines: base.lines.map((line) => ({ ...line, receivedCartons: line.cartons })),
});

const ROWS = [
  writeOff(),
  writeOff({ adjustmentId: "adj-2", lpn: "LPN-000002" }),
  writeOff({ adjustmentId: "adj-3", lpn: "LPN-000003", madeUpBy: "PRD-BU-01" }),
];
const TEE = workshopOptionLine({ orderLineId: "ol-1", sku: "CUS-TEE-001", lackingCartons: 2 });
const TWO = [
  workshopOption({ lines: [{ ...TEE, printable: false }] }),
  workshopOption({
    workshopId: OTHER_WORKSHOP_ID,
    workshopName: "Xưởng Offset Tân Phú",
    lines: [TEE],
  }),
];

function setup(
  options: unknown[],
  {
    permissions = PRODUCTION_ACTORS.coordinator,
    rows = ROWS,
    draw = () => productionOrder({ id: "po-bu", kind: "REPLACEMENT" }),
  }: { permissions?: readonly PermissionCode[]; rows?: unknown[]; draw?: () => unknown } = {},
) {
  const spies = mockProductionApi(permissions, {
    get: {
      [URL]: () => received,
      "/delay-alerts": () => bePage([]),
      [`${URL}/write-offs`]: () => rows,
      [`${URL}/sample-rounds`]: () => sampleRounds({ rounds: [], waitingRoundId: null }),
      [`/orders/${base.salesOrderId}/delivery-batches`]: () => ({
        orderId: base.salesOrderId,
        batches: [],
      }),
      "/production-orders/workshop-options": () => options,
    },
    post: { [`${URL}/replacements`]: draw },
  });
  renderProductionScreen(<ProductionOrderDetail id={base.id} />, COORDINATOR_ID);
  return spies;
}

const openTab = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.writeOffs }));

async function pickTwoAndOpen(user: ReturnType<typeof userEvent.setup>) {
  await openTab(user);
  await user.click(await screen.findByRole("checkbox", { name: "Chọn adj-1" }));
  await user.click(screen.getByRole("checkbox", { name: "Chọn adj-2" }));
  await user.click(screen.getByRole("button", { name: L.drawUp }));
  return screen.findByRole("dialog");
}

afterEach(() => {
  vi.restoreAllMocks();
  routerPush.mockClear();
});

describe("đơn bù thùng hỏng", () => {
  it("thùng đã có đơn bù không chọn lại được", async () => {
    const user = userEvent.setup();
    setup([workshopOption({ lines: [TEE] })]);
    await openTab(user);
    expect(await screen.findByText("PRD-BU-01")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.drawUp })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Chọn adj-3" })).toBeDisabled();
  });

  it("một xưởng → chỉ hiện tên, body không có workshopId; lập xong mở đơn bù", async () => {
    const user = userEvent.setup();
    const { post } = setup([workshopOption({ lines: [TEE] })]);
    const dialog = await pickTwoAndOpen(user);
    expect(within(dialog).getByText(L.cartons(2))).toBeInTheDocument();
    expect(await within(dialog).findByText(/Xưởng In Minh Phát/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: L.submit }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${URL}/replacements`, {
        adjustmentIds: ["adj-1", "adj-2"],
      }),
    );
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/admin/production-orders/po-bu"));
  });

  it("nhiều xưởng → phải chọn; xưởng không in được mã thì khoá; body có workshopId", async () => {
    const user = userEvent.setup();
    const { post } = setup(TWO);
    const dialog = await pickTwoAndOpen(user);
    const submit = within(dialog).getByRole("button", { name: L.submit });
    expect(await within(dialog).findByText(W.pickWorkshop)).toBeInTheDocument();
    expect(submit).toBeDisabled();
    await user.click(within(dialog).getByRole("radio", { name: "Xưởng In Minh Phát" }));
    expect(
      within(dialog).getByText(W.cannotPrint("Xưởng In Minh Phát", "CUS-TEE-001")),
    ).toBeInTheDocument();
    expect(submit).toBeDisabled();
    await user.click(within(dialog).getByRole("radio", { name: "Xưởng Offset Tân Phú" }));
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`${URL}/replacements`, {
        adjustmentIds: ["adj-1", "adj-2"],
        workshopId: OTHER_WORKSHOP_ID,
      }),
    );
  });

  it("409 PRODUCTION_ORDER_NOTHING_SHORT với hai mã → bảo lập riêng từng mã", async () => {
    const user = userEvent.setup();
    const CAP = "CUS-CAP-002";
    setup([workshopOption({ lines: [TEE, { ...TEE, orderLineId: "ol-2", sku: CAP }] })], {
      rows: [writeOff(), writeOff({ adjustmentId: "adj-2", lpn: "LPN-000002", sku: CAP })],
      draw: () => {
        throw apiError(409, "PRODUCTION_ORDER_NOTHING_SHORT");
      },
    });
    const dialog = await pickTwoAndOpen(user);
    const submit = within(dialog).getByRole("button", { name: L.submit });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    expect(await within(dialog).findByText(L.nothingShort)).toBeInTheDocument();
  });

  it("chỉ một mã mà không đợt nào thiếu → chỉ sang thẻ giao thiếu, không bảo lập riêng từng mã", async () => {
    const user = userEvent.setup();
    setup([workshopOption({ lines: [TEE] })], {
      draw: () => {
        throw apiError(409, "PRODUCTION_ORDER_NOTHING_SHORT");
      },
    });
    await openTab(user);
    await user.click(await screen.findByRole("checkbox", { name: "Chọn adj-1" }));
    await user.click(screen.getByRole("button", { name: L.drawUp }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: L.submit });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    expect(await within(dialog).findByText(L.nothingShortOne)).toBeInTheDocument();
  });

  it("chỉ đọc (Sales Manager) → thấy bảng, không có ô chọn / nút lập", async () => {
    const user = userEvent.setup();
    setup([], { permissions: PRODUCTION_ACTORS.salesManager });
    await openTab(user);
    expect(await screen.findByText("LPN-000001")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.drawUp })).not.toBeInTheDocument();
  });

  it("không có thùng hỏng → không có tab", async () => {
    const { get } = setup([], { rows: [] });
    await waitFor(() =>
      expect(get.mock.calls.some(([url]) => url === `${URL}/write-offs`)).toBe(true),
    );
    expect(
      screen.queryByRole("tab", { name: PRODUCTION_LABELS.detail.tabs.writeOffs }),
    ).not.toBeInTheDocument();
  });
});
