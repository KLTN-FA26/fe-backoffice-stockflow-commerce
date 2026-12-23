/**
 * Lập đơn sản xuất theo xưởng của kho (ADR-0023): kho một xưởng không có gì để chọn, kho nhiều xưởng thì Điều phối chọn
 * xưởng, dòng và số thùng; một đợt nhận nhiều đơn. Kèm lỗi 409 và lập đơn giao bù.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";
import { MAKE_UP_DRAW_UP_LABELS, WORKSHOP_CHOICE_LABELS as W } from "@/constants/labels-workshop";
import { apiError } from "@/test/api-screen";
import { mockProductionApi, renderProductionScreen, routerPush } from "@/test/production-screen";
import { clickRowAction } from "@/test/ui-actions";

import {
  bePage,
  OTHER_WORKSHOP_ID,
  otherWorkshopDto,
  PRODUCTION_ACTORS,
  productionOrder,
  WORKSHOP_ID,
  workshopDto,
  workshopOption,
  workshopOptionLine,
} from "../__fixtures__/production-order";
import { schedule, shortBatch } from "../__fixtures__/schedule";
import { ProductionWorkspace } from "../components/ProductionWorkspace";

import type { WorkshopOption } from "../workshop-choice-schemas";

const D = PRODUCTION_LABELS.drawUp;
const OPTIONS = "/production-orders/workshop-options";

const BAG = workshopOptionLine();
const CUP = workshopOptionLine({ orderLineId: "ol-10", sku: "CUS-CUP-010", lackingCartons: 4 });

/** Xưởng 1 in được túi, không in được ly; xưởng 2 in được cả hai. */
const TWO: WorkshopOption[] = [
  workshopOption({
    lines: [
      { ...BAG, lastPrintedAt: "2026-11-02T03:00:00Z" },
      { ...CUP, printable: false, keepsPlates: false },
    ],
  }),
  workshopOption({
    workshopId: OTHER_WORKSHOP_ID,
    workshopCode: "XUONG-02",
    workshopName: "Xưởng Offset Tân Phú",
    standardLeadDays: 10,
    lines: [{ ...BAG, keepsPlates: false }, CUP],
  }),
];

const batch = shortBatch({
  shortCartons: 10,
  lines: [
    { orderLineId: "ol-9", sku: "CUS-BAG-009", cartons: 6 },
    { orderLineId: "ol-10", sku: "CUS-CUP-010", cartons: 4 },
  ],
});

function setup(
  options: () => unknown,
  { create, search = "?tab=batches" }: { create?: () => unknown; search?: string } = {},
) {
  const user = userEvent.setup();
  const drawn = () => productionOrder({ id: "po-new", code: "PRD-NEW-01" });
  const spies = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
    get: {
      "/production-schedule": () => schedule({ shortBatches: [batch] }),
      "/production-orders": () => bePage([]),
      "/workshops": () => [workshopDto(), otherWorkshopDto()],
      [OPTIONS]: options,
    },
    post: { "/production-orders": create ?? drawn, "/production-orders/make-ups": create ?? drawn },
  });
  renderProductionScreen(<ProductionWorkspace />, "u-test", search);
  return { user, ...spies };
}

async function openPanel(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByText("SO-2026-0050");
  await clickRowAction(user, D.openDetail, await screen.findByRole("tabpanel"));
  return screen.findByRole("dialog");
}

const submitOf = (dialog: HTMLElement) => within(dialog).getByRole("button", { name: D.submit });

afterEach(() => {
  vi.restoreAllMocks();
  routerPush.mockClear();
});

describe("kho có một xưởng đang dùng", () => {
  const one = () => [workshopOption({ lines: [BAG, CUP] })];

  it("không có gì để chọn, chỉ hiện tên xưởng; body không có workshopId lẫn lines", async () => {
    const { user, post, get } = setup(one);
    const dialog = await openPanel(user);
    expect(await within(dialog).findByText(/Xưởng: Xưởng In Minh Phát/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("table", { name: W.options })).not.toBeInTheDocument();
    await user.click(submitOf(dialog));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders", {
        salesOrderId: "so-2",
        deliveryBatchSeq: 2,
      }),
    );
    expect(get).toHaveBeenCalledWith(
      OPTIONS,
      expect.objectContaining({ params: { salesOrderId: "so-2", batchSeq: 2 } }),
    );
  });

  it("xưởng đó không in được một dòng → khoá nút, nói dòng nào", async () => {
    const { user, post } = setup(() => [
      workshopOption({ lines: [BAG, { ...CUP, printable: false }] }),
    ]);
    const dialog = await openPanel(user);
    expect(
      await within(dialog).findByText(W.cannotPrint("Xưởng In Minh Phát", "CUS-CUP-010")),
    ).toBeInTheDocument();
    expect(submitOf(dialog)).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it("kho chưa có xưởng đang dùng → báo, có lối sang Xưởng in", async () => {
    const { user } = setup(() => []);
    const dialog = await openPanel(user);
    expect((await within(dialog).findAllByText(W.noWorkshop)).length).toBeGreaterThan(0);
    expect(within(dialog).getByRole("link", { name: W.goToWorkshops })).toHaveAttribute(
      "href",
      "/admin/workshops",
    );
    expect(submitOf(dialog)).toBeDisabled();
  });
});

describe("kho có nhiều xưởng đang dùng", () => {
  it("không chọn sẵn xưởng nào; hiện dữ kiện từng xưởng; chưa chọn thì khoá nút", async () => {
    const { user } = setup(() => TWO);
    const dialog = await openPanel(user);
    const table = await within(dialog).findByRole("table", { name: W.options });
    for (const radio of within(table).getAllByRole("radio")) expect(radio).not.toBeChecked();
    expect(submitOf(dialog)).toBeDisabled();
    expect(submitOf(dialog)).toHaveAccessibleDescription(W.pickWorkshop);
    const cup = within(table).getByRole("row", { name: /CUS-CUP-010/ });
    expect(within(cup).getByText(W.notPrintable)).toBeInTheDocument();
    const bag = within(table).getByRole("row", { name: /CUS-BAG-009/ });
    expect(bag).toHaveTextContent("Giữ khuôn · in 02/11/2026");
    expect(bag).toHaveTextContent("Không giữ khuôn · chưa in");
  });

  it("chọn xưởng, dòng, số thùng → body đúng; đợt còn thiếu thì ở lại, báo và bỏ phần đã chọn", async () => {
    const { user, post } = setup(() => TWO);
    const dialog = await openPanel(user);
    await user.click(await within(dialog).findByRole("radio", { name: "Xưởng In Minh Phát" }));
    expect(within(dialog).getByText(W.pickLines)).toBeInTheDocument();
    // Dòng xưởng này không in được: không tick được
    expect(
      within(dialog).getByRole("checkbox", { name: W.giveLine("CUS-CUP-010") }),
    ).toBeDisabled();
    await user.click(within(dialog).getByRole("checkbox", { name: W.giveLine("CUS-BAG-009") }));
    const cartons = within(dialog).getByRole("textbox", { name: W.cartonsOf("CUS-BAG-009") });
    expect(cartons).toHaveValue("6");
    await user.clear(cartons);
    await user.type(cartons, "7");
    expect(within(dialog).getByText(W.cartonsRange(6))).toBeInTheDocument();
    expect(submitOf(dialog)).toBeDisabled();
    await user.clear(cartons);
    await user.type(cartons, "5");
    await user.click(submitOf(dialog));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders", {
        salesOrderId: "so-2",
        deliveryBatchSeq: 2,
        workshopId: WORKSHOP_ID,
        lines: [{ orderLineId: "ol-9", cartons: 5 }],
      }),
    );
    expect(await screen.findByText(new RegExp(D.drawnStay("PRD-NEW-01")))).toBeInTheDocument();
    expect(routerPush).not.toHaveBeenCalled();
    for (const radio of screen.getAllByRole("radio")) expect(radio).not.toBeChecked();
  });

  it("'Giao hết' tick mọi dòng xưởng in được; đổi xưởng thì chọn lại từ đầu", async () => {
    const { user, post } = setup(() => TWO);
    const dialog = await openPanel(user);
    await user.click(await within(dialog).findByRole("radio", { name: "Xưởng In Minh Phát" }));
    await user.click(within(dialog).getByRole("checkbox", { name: W.giveAll }));
    expect(within(dialog).getByRole("checkbox", { name: W.giveLine("CUS-BAG-009") })).toBeChecked();
    await user.click(within(dialog).getByRole("radio", { name: "Xưởng Offset Tân Phú" }));
    expect(
      within(dialog).getByRole("checkbox", { name: W.giveLine("CUS-BAG-009") }),
    ).not.toBeChecked();
    await user.click(within(dialog).getByRole("checkbox", { name: W.giveAll }));
    await user.click(submitOf(dialog));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders", {
        salesOrderId: "so-2",
        deliveryBatchSeq: 2,
        workshopId: OTHER_WORKSHOP_ID,
        lines: [
          { orderLineId: "ol-9", cartons: 6 },
          { orderLineId: "ol-10", cartons: 4 },
        ],
      }),
    );
    // Đợt cuối đã giao đủ → mở đơn nháp
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/admin/production-orders/po-new"));
  });
});

describe("lỗi khi lập", () => {
  it("WORKSHOP_CHOICE_REQUIRED (kho vừa có thêm xưởng) → báo và tải lại xưởng để chọn", async () => {
    let options: WorkshopOption[] = [workshopOption({ lines: [BAG, CUP] })];
    const { user } = setup(() => options, {
      create: () => {
        options = TWO;
        throw apiError(409, "WORKSHOP_CHOICE_REQUIRED");
      },
    });
    const dialog = await openPanel(user);
    await waitFor(() => expect(submitOf(dialog)).toBeEnabled());
    await user.click(submitOf(dialog));
    expect(await within(dialog).findByRole("table", { name: W.options })).toBeInTheDocument();
    expect(within(dialog).getAllByText(/xưởng/i).length).toBeGreaterThan(0);
    expect(submitOf(dialog)).toBeDisabled();
  });

  it("WORKSHOP_CANNOT_PRINT → câu của BE nêu xưởng và mã", async () => {
    const message = "Xưởng In Minh Phát không in được CUS-CUP-010 (Offset).";
    const { user } = setup(() => [workshopOption({ lines: [BAG, CUP] })], {
      create: () => {
        throw apiError(409, "WORKSHOP_CANNOT_PRINT", undefined, message);
      },
    });
    const dialog = await openPanel(user);
    await waitFor(() => expect(submitOf(dialog)).toBeEnabled());
    await user.click(submitOf(dialog));
    expect(await within(dialog).findByText(message)).toBeInTheDocument();
  });

  it("không tải được xưởng → báo, có nút tải lại, khoá nút lập", async () => {
    let fail = true;
    const { user } = setup(() => {
      if (fail) throw apiError(404, "ORDER_NOT_FOUND");
      return [workshopOption({ lines: [BAG, CUP] })];
    });
    const dialog = await openPanel(user);
    const retry = await within(dialog).findByRole("button", { name: W.retry });
    expect(submitOf(dialog)).toBeDisabled();
    fail = false;
    await user.click(retry);
    await waitFor(() => expect(submitOf(dialog)).toBeEnabled());
  });
});

describe("đang chọn xưởng", () => {
  it("lần đọc lại xưởng bị lỗi → vẫn giữ bảng chọn đã tải, không thay bằng câu báo lỗi", async () => {
    let reads = 0;
    const { user } = setup(
      () => {
        reads += 1;
        if (reads > 1) throw apiError(503, "BACKEND_UNAVAILABLE");
        return TWO;
      },
      {
        create: () => {
          throw apiError(409, "PRODUCTION_ORDER_EXCEEDS_SHORTAGE");
        },
      },
    );
    const dialog = await openPanel(user);
    await user.click(await within(dialog).findByRole("radio", { name: "Xưởng In Minh Phát" }));
    await user.click(within(dialog).getByRole("checkbox", { name: W.giveLine("CUS-BAG-009") }));
    await user.click(submitOf(dialog));
    await waitFor(() => expect(reads).toBeGreaterThan(1));
    expect(within(dialog).getByRole("table", { name: W.options })).toBeInTheDocument();
    expect(within(dialog).queryByText(new RegExp(W.loadFailed))).toBeNull();
  });
});

describe("lập đơn giao bù (?makeUp=)", () => {
  const link = "?makeUp=card-1&makeUpOrder=so-2";

  it("nhiều xưởng → chọn xưởng, dòng, thùng; body có cardId; lập đủ thì mở đơn", async () => {
    const { user, post, get } = setup(() => TWO, { search: link });
    const dialog = await screen.findByRole("dialog", { name: MAKE_UP_DRAW_UP_LABELS.title });
    await user.click(await within(dialog).findByRole("radio", { name: "Xưởng Offset Tân Phú" }));
    await user.click(within(dialog).getByRole("checkbox", { name: W.giveAll }));
    await user.click(submitOf(dialog));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders/make-ups", {
        cardId: "card-1",
        workshopId: OTHER_WORKSHOP_ID,
        lines: [
          { orderLineId: "ol-9", cartons: 6 },
          { orderLineId: "ol-10", cartons: 4 },
        ],
      }),
    );
    expect(get).toHaveBeenCalledWith(
      OPTIONS,
      expect.objectContaining({ params: { cardId: "card-1" } }),
    );
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith("/admin/production-orders/po-new"));
  });

  it("một xưởng → body chỉ có cardId", async () => {
    const { user, post } = setup(() => [workshopOption()], { search: link });
    const dialog = await screen.findByRole("dialog", { name: MAKE_UP_DRAW_UP_LABELS.title });
    await waitFor(() => expect(submitOf(dialog)).toBeEnabled());
    await user.click(submitOf(dialog));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/production-orders/make-ups", { cardId: "card-1" }),
    );
  });

  it("không còn thiếu thùng nào → nói rõ, khoá nút", async () => {
    setup(() => [workshopOption({ lines: [] })], { search: link });
    const dialog = await screen.findByRole("dialog", { name: MAKE_UP_DRAW_UP_LABELS.title });
    expect((await within(dialog).findAllByText(W.nothingShort)).length).toBeGreaterThan(0);
    expect(submitOf(dialog)).toBeDisabled();
  });

  it("không có production-orders:CREATE → không mở, không gọi workshop-options", async () => {
    const { get } = mockProductionApi(PRODUCTION_ACTORS.salesManager, {
      get: {
        "/production-schedule": () => schedule(),
        "/production-orders": () => bePage([]),
        "/workshops": () => [workshopDto()],
      },
    });
    renderProductionScreen(<ProductionWorkspace />, "u-test", link);
    await screen.findAllByRole("tab");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => url === OPTIONS)).toBe(false);
  });
});
