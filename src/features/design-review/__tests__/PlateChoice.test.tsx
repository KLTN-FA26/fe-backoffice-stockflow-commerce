/**
 * The plate choice at approval (BE origin/develop `DesignReviewController.PlateChoiceRequest`, `PlateSets.Options`,
 * `DesignReviewService.requirePlateChoice`; KE-HOACH 3.11.4): the rules per kind, the body, the dialog and the refusals.
 */

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api as client } from "@/lib/api/client";
import { apiError, bePage, mockApi, renderScreen } from "@/test/api-screen";

import { DesignReviewDetail } from "..";
import { decisionBody } from "../decision-body";
import { designReviewErrorMessage, roundOutcomeMessage } from "../errors";
import {
  designPlateOptionsSchema,
  initialPlateFields,
  plateChoiceIssues,
  plateChoiceOptions,
  platePriceOf,
  toPlateChoice,
} from "../schemas-plate";
import { pictureOnly } from "./artwork-slot";
import {
  ARTIFACTS,
  CUSTOMER,
  CUSTOMER_ID,
  DESIGN_ID,
  fillCustomerSku,
  PENDING_DESIGN,
  PLATE_OPTIONS_NEW,
  PLATE_OPTIONS_REVISION,
  plateOptionsRoute,
  platesShown,
  skuCheckRoute,
  TYPED_SKU,
} from "./fixtures";

import type { DesignPlateFields } from "../schemas-plate";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const PER_RUN_OPTIONS = {
  method: { code: "SCREEN", plateReuse: "PER_RUN" },
  allowed: ["PER_RUN"],
  refused: { NEW: "PER_RUN_METHOD", REUSE_PARENT: "PER_RUN_METHOD", PARTIAL: "PER_RUN_METHOD" },
};
/** A revision whose parent's set expired: only NEW, the parent kinds shown disabled with the reason. */
const EXPIRED_PARENT_OPTIONS = {
  method: { code: "OFFSET", plateReuse: "REUSABLE" },
  parent: {
    sku: "CUP-12OZ-WHT-OLD",
    plateSet: {
      id: "0s000000-0000-7000-8000-000000000002",
      status: "IN_USE",
      expired: true,
      unitsPrinted: 0,
      cost: 1500000,
    },
  },
  allowed: ["NEW"],
  refused: {
    REUSE_PARENT: "PARENT_SET_EXPIRED",
    PARTIAL: "PARENT_SET_EXPIRED",
    PER_RUN: "KEPT_METHOD",
  },
};

const revision = designPlateOptionsSchema.parse(PLATE_OPTIONS_REVISION);
const fields = (patch: Partial<DesignPlateFields>): DesignPlateFields => ({
  kind: null,
  plateCount: "",
  ...patch,
});

describe("plate options and choice — schema and body", () => {
  it("parses the BE answer, null members omitted (Jackson non_null)", () => {
    const options = designPlateOptionsSchema.parse(PLATE_OPTIONS_NEW);
    expect(options.parent).toBeNull();
    expect(options.refused.PER_RUN).toBe("KEPT_METHOD");
    expect(revision.parent?.plateSet?.holderName).toBe("Xưởng Bình Dương");
    expect(options.unitPrice).toBe(400000);
    const { unitPrice, ...unpriced } = PLATE_OPTIONS_NEW;
    void unitPrice;
    expect(designPlateOptionsSchema.parse(unpriced).unitPrice).toBeNull();
  });

  it("shows offered kinds, the parent's refusals disabled, hides kinds that do not apply", () => {
    expect(plateChoiceOptions(designPlateOptionsSchema.parse(PLATE_OPTIONS_NEW))).toEqual([
      { kind: "NEW", allowed: true, reason: null },
    ]);
    expect(plateChoiceOptions(designPlateOptionsSchema.parse(EXPIRED_PARENT_OPTIONS))).toEqual([
      { kind: "NEW", allowed: true, reason: null },
      { kind: "REUSE_PARENT", allowed: false, reason: "PARENT_SET_EXPIRED" },
      { kind: "PARTIAL", allowed: false, reason: "PARENT_SET_EXPIRED" },
    ]);
  });

  it("chooses the one kind offered; several offered → nothing chosen", () => {
    expect(initialPlateFields(designPlateOptionsSchema.parse(PER_RUN_OPTIONS)).kind).toBe(
      "PER_RUN",
    );
    expect(initialPlateFields(revision).kind).toBeNull();
    expect(initialPlateFields(undefined).kind).toBeNull();
  });

  it("a kind is all NEW / PER_RUN / REUSE_PARENT need: no money, no plate count", () => {
    expect(plateChoiceIssues(revision, fields({}))).toEqual({ kind: "Chọn khuôn" });
    expect(toPlateChoice(revision, fields({ kind: "NEW", plateCount: "3" }))).toEqual({
      kind: "NEW",
    });
    const perRun = designPlateOptionsSchema.parse(PER_RUN_OPTIONS);
    expect(toPlateChoice(perRun, fields({ kind: "PER_RUN" }))).toEqual({ kind: "PER_RUN" });
    expect(toPlateChoice(revision, fields({ kind: "REUSE_PARENT" }))).toEqual({
      kind: "REUSE_PARENT",
    });
  });

  it("PARTIAL: plate count 1-14 or empty (every plate)", () => {
    expect(toPlateChoice(revision, fields({ kind: "PARTIAL" }))).toEqual({ kind: "PARTIAL" });
    expect(toPlateChoice(revision, fields({ kind: "PARTIAL", plateCount: "2" }))).toEqual({
      kind: "PARTIAL",
      plateCount: 2,
    });
    expect(plateChoiceIssues(revision, fields({ kind: "PARTIAL", plateCount: "15" }))).toEqual({
      plateCount: "Từ 1 đến 14 khuôn",
    });
  });

  it("the price to read: the plates of the design, for PARTIAL the count typed; none when reused", () => {
    expect(platePriceOf(revision, fields({}), 3)).toBeNull();
    expect(platePriceOf(revision, fields({ kind: "REUSE_PARENT" }), 3)).toBeNull();
    const price = (patch: Partial<DesignPlateFields>, plates: number | null) =>
      platePriceOf(revision, fields(patch), plates);
    expect(price({ kind: "NEW" }, 3)).toEqual({ plateCount: 3, unitPrice: 400000 });
    expect(price({ kind: "NEW" }, null)).toEqual({ plateCount: null, unitPrice: 400000 });
    expect(price({ kind: "PARTIAL", plateCount: "2" }, 3)).toEqual({
      plateCount: 2,
      unitPrice: 400000,
    });
    // Empty = every plate; a count out of range is not counted
    expect(price({ kind: "PARTIAL" }, 3)?.plateCount).toBe(3);
    expect(price({ kind: "PARTIAL", plateCount: "99" }, 3)?.plateCount).toBe(3);
  });

  it("a kind not offered is not a choice", () => {
    const options = designPlateOptionsSchema.parse(PLATE_OPTIONS_NEW);
    expect(toPlateChoice(options, fields({ kind: "REUSE_PARENT" }))).toBeNull();
  });

  it("decisionBody carries plateChoice when approving only", () => {
    const plateChoice = { kind: "NEW" as const };
    expect(
      decisionBody({
        id: DESIGN_ID,
        version: 7,
        approved: true,
        notes: undefined,
        customerSku: "X-1",
        plateChoice,
      }),
    ).toEqual({ version: 7, approved: true, customerSku: "X-1", plateChoice });
    expect(
      decisionBody({ id: DESIGN_ID, version: 7, approved: false, notes: "Sửa", plateChoice }),
    ).toEqual({ version: 7, approved: false, notes: "Sửa" });
  });
});

describe("plate refusals in Vietnamese", () => {
  it("PLATE_CHOICE_NOT_ALLOWED names the reason from details.reason", () => {
    const error = apiError(409, "PLATE_CHOICE_NOT_ALLOWED", undefined, "Plate choice ...", {
      reason: "PARENT_SET_EXPIRED",
      choice: "REUSE_PARENT",
    });
    expect(designReviewErrorMessage(error)).toBe(
      "Lựa chọn khuôn này không còn dùng được (Khuôn cũ hết hạn lưu) — chọn lại.",
    );
    expect(
      designReviewErrorMessage(apiError(409, "PLATE_CHOICE_NOT_ALLOWED", undefined, "Plate")),
    ).toBe("Lựa chọn khuôn này không còn dùng được — chọn lại.");
  });

  it("PLATE_CHOICE_REQUIRED and PLATE_SET_INVALID never show the BE's English", () => {
    expect(
      designReviewErrorMessage(
        apiError(400, "PLATE_CHOICE_REQUIRED", undefined, "Choose the plates of the design first"),
      ),
    ).toBe("Chọn khuôn cho thiết kế trước khi duyệt.");
    expect(
      roundOutcomeMessage(
        { errorCode: "PLATE_SET_INVALID", message: "The plate cost is above 0" },
        "x",
      ),
    ).toMatch(/^Thông tin khuôn không hợp lệ/);
  });
});

const detailUrl = `/designs/${DESIGN_ID}`;
const reviewUrl = `${detailUrl}/reviews`;

function openDetail(options: unknown, post: Record<string, () => unknown> = {}) {
  const api = mockApi("PRODUCTION_COORDINATOR", {
    get: {
      [detailUrl]: () => PENDING_DESIGN,
      [`${detailUrl}/artifacts`]: () => ARTIFACTS,
      [`${detailUrl}/history`]: () => bePage([]),
      [`/customers/${CUSTOMER_ID}`]: () => CUSTOMER,
      ...skuCheckRoute(DESIGN_ID),
      ...plateOptionsRoute(DESIGN_ID, options),
    },
    post,
  });
  renderScreen(
    <DesignReviewDetail id={DESIGN_ID} artworkOf={pictureOnly} />,
    "PRODUCTION_COORDINATOR",
  );
  return api;
}

async function openApprove(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Duyệt" }));
  const dialog = await screen.findByRole("dialog");
  await fillCustomerSku(user, dialog);
  return dialog;
}

describe("approve dialog — plates", () => {
  it("a revision: cannot approve until a kind is chosen; PARTIAL shows its price and sends the plate count", async () => {
    const api = openDetail(PLATE_OPTIONS_REVISION, {
      [reviewUrl]: () => ({ ...PENDING_DESIGN, status: "APPROVED" }),
    });
    const user = userEvent.setup();
    const dialog = await openApprove(user);
    const group = await within(dialog).findByRole("radiogroup", { name: "Khuôn" });
    expect(within(dialog).getByText(/Mã cũ CUP-12OZ-WHT-OLD · Đang dùng/)).toBeInTheDocument();
    const approve = within(dialog).getByRole("button", { name: "Duyệt" });
    expect(approve).toBeDisabled();
    expect(within(dialog).queryByText("Tiền khuôn")).toBeNull();
    await user.click(within(group).getByRole("radio", { name: "Làm một phần" }));
    expect(within(dialog).queryByRole("textbox", { name: /giá khuôn|chi phí/i })).toBeNull();
    expect(within(dialog).getByText("400.000 ₫ / bản")).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Số khuôn làm lại"), "2");
    expect(within(dialog).getByText("2 bản × 400.000 ₫ = 800.000 ₫")).toBeInTheDocument();
    await waitFor(() => expect(approve).toBeEnabled());
    await user.click(approve);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(reviewUrl, {
        version: 7,
        approved: true,
        customerSku: TYPED_SKU,
        plateChoice: { kind: "PARTIAL", plateCount: 2 },
      }),
    );
  });

  it("no price for the method: said, and the approval still goes through", async () => {
    const api = openDetail(
      { ...PLATE_OPTIONS_NEW, unitPrice: undefined },
      { [reviewUrl]: () => ({ ...PENDING_DESIGN, status: "APPROVED" }) },
    );
    const user = userEvent.setup();
    const dialog = await openApprove(user);
    await platesShown(dialog);
    expect(within(dialog).getByText("Chưa có giá")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(reviewUrl, {
        version: 7,
        approved: true,
        customerSku: TYPED_SKU,
        plateChoice: { kind: "NEW" },
      }),
    );
  });

  it("a parent's set refused: the kind is disabled with the reason; a kind that does not apply is hidden", async () => {
    openDetail(EXPIRED_PARENT_OPTIONS);
    const user = userEvent.setup();
    const dialog = await openApprove(user);
    const group = await within(dialog).findByRole("radiogroup", { name: "Khuôn" });
    expect(within(group).getByRole("radio", { name: "Làm khuôn mới" })).toBeChecked();
    expect(within(group).getByRole("radio", { name: "Dùng lại khuôn cũ" })).toBeDisabled();
    expect(within(dialog).getByText("Dùng lại khuôn cũ: Khuôn cũ hết hạn lưu")).toBeInTheDocument();
    expect(within(group).queryByRole("radio", { name: "Khuôn mỗi lần in" })).toBeNull();
  });

  it("the BE refuses the kind (409 PLATE_CHOICE_NOT_ALLOWED) → Vietnamese reason, the options read again", async () => {
    const api = openDetail(PLATE_OPTIONS_NEW, {
      [reviewUrl]: () => {
        throw apiError(409, "PLATE_CHOICE_NOT_ALLOWED", undefined, "Plate choice NEW ...", {
          reason: "PER_RUN_METHOD",
          choice: "NEW",
        });
      },
    });
    const user = userEvent.setup();
    const dialog = await openApprove(user);
    await platesShown(dialog);
    await user.click(within(dialog).getByRole("button", { name: "Duyệt" }));
    expect(
      await within(dialog).findByText(
        "Lựa chọn khuôn này không còn dùng được (Cách in làm khuôn mỗi lần) — chọn lại.",
      ),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/Plate choice/)).toBeNull();
    await waitFor(() =>
      expect(
        api.get.mock.calls.filter((call) => call[0] === `${detailUrl}/plate-options`),
      ).toHaveLength(2),
    );
  });

  it("the options cannot be read → said in the dialog, approve stays off", async () => {
    openDetail(PLATE_OPTIONS_NEW);
    const api = vi.mocked(client.get);
    const original = api.getMockImplementation();
    api.mockImplementation(async (url: string, config?: unknown) => {
      if (url === `${detailUrl}/plate-options`) throw apiError(404, "NOT_FOUND");
      if (!original) throw new Error("no mock");
      return original(url, config as never);
    });
    const user = userEvent.setup();
    const dialog = await openApprove(user);
    expect(await within(dialog).findByText(/Không tải được lựa chọn khuôn/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Duyệt" })).toBeDisabled();
  });
});
