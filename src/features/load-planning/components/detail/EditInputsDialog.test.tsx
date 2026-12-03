import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LOAD_PLAN_ERROR_MESSAGES as ERRORS, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import {
  PLAN_ID,
  SHIPMENT_ID,
  VEHICLE_TYPE_ID,
  candidateFixture,
  planFixture,
} from "../../__fixtures__/plans";
import {
  LOAD_PLAN_ACTORS as ACTORS,
  mockLoadPlanApi,
  renderLoadPlanScreen,
} from "../../__fixtures__/render-plan";
import { loadPlanErrorMessage } from "../../errors";
import { EditInputsDialog } from "./EditInputsDialog";

import type { PlanDetail } from "../../plan-types";
import type { PlanPreviewStarters } from "./usePlanPreview";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const D = UI_LABELS.loadPlan.dialog.editInputs;
const PATH = `/fulfillment/load-plans/${PLAN_ID}`;
const OTHER_TYPE_ID = "33333333-0000-4000-8000-000000000002";
const SAVED_VERSION = 9;

const typeRow = (vehicleTypeId: string, code: string, name: string) => ({
  vehicleTypeId,
  code,
  name,
  kind: "PICKUP",
  innerLengthMm: 1500,
  innerWidthMm: 1140,
  innerHeightMm: 500,
  maxPayloadKg: 800,
  availableCount: 10,
  status: "ACTIVE",
});

/** Kế hoạch chưa có xe: đổi đầu vào lưu ngay rồi tính (đường cũ). */
const DRAFT_PLAN = planFixture({ status: "DRAFT", vehicles: [], calculatedAt: null });

/** Phần bắt đầu tính chưa lưu của trang (XEP-THU), giả lập: `previewInputs` trả câu lỗi hoặc null. */
function previewStub(): PlanPreviewStarters & { previewInputs: ReturnType<typeof vi.fn> } {
  return {
    running: false,
    startPlan: vi.fn(),
    startVehicle: vi.fn(),
    previewInputs: vi.fn().mockResolvedValue(null),
  };
}

/** BE: lưu đầu vào trả bản kế hoạch DRAFT (version tăng), tính xong trả bản PLANNED có xe. */
function renderDialog(plan: PlanDetail = DRAFT_PLAN, preview = previewStub()) {
  const onClose = vi.fn();
  const onNotice = vi.fn();
  const spies = mockLoadPlanApi(ACTORS.dispatcher, {
    get: {
      [PATH]: () => plan,
      "/fulfillment/load-plan-candidates": () => [candidateFixture()],
      "/fulfillment/vehicle-types": () => ({
        items: [
          typeRow(VEHICLE_TYPE_ID, "40HC", "Container 40' High Cube"),
          typeRow(OTHER_TYPE_ID, "TRUCK-2T5", "Xe tải 2,5 tấn"),
        ],
        page: 0,
        size: 100,
        totalElements: 2,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      }),
    },
    put: { [`${PATH}/inputs`]: () => ({ ...plan, status: "DRAFT", version: SAVED_VERSION }) },
    post: { [`${PATH}/calculation`]: () => ({ ...plan, version: SAVED_VERSION + 1 }) },
  });
  renderLoadPlanScreen(
    <EditInputsDialog plan={plan} onClose={onClose} onNotice={onNotice} preview={preview} />,
  );
  return { ...spies, onClose, onNotice, preview };
}

async function openReady() {
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByText(candidateFixture().code);
  await within(dialog).findByRole("checkbox", { name: "Xe tải 2,5 tấn" });
  return dialog;
}

const submitButton = (dialog: HTMLElement) =>
  within(dialog).getByRole("button", { name: new RegExp(`${D.confirm}|${D.confirming}`) });

describe("EditInputsDialog — nhãn", () => {
  it("item 17: titled 'Sửa kế hoạch LP-…', no intro sentence; the submit button still says it saves and recalculates", async () => {
    renderDialog();
    const dialog = await openReady();
    expect(D.confirm).toBe("Lưu và tính lại xe");
    expect(
      within(dialog).getByRole("heading", { name: `Sửa kế hoạch ${planFixture().code}` }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Lưu và tính lại xe" })).toBeEnabled();
    expect(within(dialog).queryByRole("button", { name: "Lưu thay đổi" })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/tính lại xếp xe ngay/)).not.toBeInTheDocument();
    // Mục 18: không còn hai dòng hướng dẫn của màn lập mới
    expect(within(dialog).queryByText(/Chọn nguyên lô/)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Chọn các loại xe được dùng/)).not.toBeInTheDocument();
  });

  it("item 19: shows the selected types plus at most two others, the rest behind 'Xem thêm n loại'", async () => {
    const user = userEvent.setup();
    const extra = ["A", "B", "C", "D"].map((letter, index) =>
      typeRow(`44444444-0000-4000-8000-00000000000${index}`, `X-${letter}`, `Xe loại ${letter}`),
    );
    const plan = planFixture();
    mockLoadPlanApi(ACTORS.dispatcher, {
      get: {
        [PATH]: () => plan,
        "/fulfillment/load-plan-candidates": () => [candidateFixture()],
        "/fulfillment/vehicle-types": () => ({
          items: [typeRow(VEHICLE_TYPE_ID, "40HC", "Container 40' High Cube"), ...extra],
          page: 0,
          size: 100,
          totalElements: 5,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        }),
      },
    });
    renderLoadPlanScreen(
      <EditInputsDialog plan={plan} onClose={vi.fn()} onNotice={vi.fn()} preview={previewStub()} />,
    );
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("checkbox", { name: "Container 40' High Cube" });
    const types = () =>
      within(dialog)
        .getAllByRole("checkbox")
        .map((box) => box.getAttribute("aria-label") ?? "")
        .filter((label) => /^(Xe loại|Container)/.test(label));
    expect(types()).toHaveLength(3); // 1 loại đã chọn + 2 loại khác
    expect(types()).toContain("Container 40' High Cube");
    await user.click(within(dialog).getByRole("button", { name: "Xem thêm 2 loại" }));
    expect(types()).toHaveLength(5);
  });
});

describe("EditInputsDialog — chọn sẵn đầu vào hiện tại của kế hoạch", () => {
  it("opens with the plan's vehicle type, mode and shipment already selected", async () => {
    const plan = planFixture({ selectionMode: "FEWEST_VEHICLES" });
    renderDialog(plan);
    const dialog = await openReady();
    // Loại xe của kế hoạch: tick; loại khác trong danh mục: không tick
    expect(within(dialog).getByRole("checkbox", { name: "Container 40' High Cube" })).toBeChecked();
    expect(within(dialog).getByRole("checkbox", { name: "Xe tải 2,5 tấn" })).not.toBeChecked();
    expect(within(dialog).getByRole("radio", { name: /Ít xe nhất/ })).toBeChecked();
    expect(
      within(dialog).getByRole("checkbox", { name: new RegExp(candidateFixture().code) }),
    ).toBeChecked();
  });

  it("a plan computed with 'Xe tải 2,5 tấn' opens with that type ticked (and only it)", async () => {
    const base = planFixture();
    const plan = planFixture({
      vehicleTypes: [
        {
          ...base.vehicleTypes[0],
          vehicleTypeId: OTHER_TYPE_ID,
          code: "TRUCK-2T5",
          name: "Xe tải 2,5 tấn",
        },
      ],
    });
    renderDialog(plan);
    const dialog = await openReady();
    expect(within(dialog).getByRole("checkbox", { name: "Xe tải 2,5 tấn" })).toBeChecked();
    expect(
      within(dialog).getByRole("checkbox", { name: "Container 40' High Cube" }),
    ).not.toBeChecked();
  });
});

describe("EditInputsDialog — lưu rồi tính lại", () => {
  it("PUTs the inputs, then POSTs the calculation with the version the save returned, then closes", async () => {
    const user = userEvent.setup();
    const { put, post, onClose, onNotice } = renderDialog();
    const dialog = await openReady();
    await user.click(within(dialog).getByRole("checkbox", { name: "Xe tải 2,5 tấn" }));
    await user.click(submitButton(dialog));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledTimes(1);
    expect(put.mock.calls[0][0]).toBe(`${PATH}/inputs`);
    expect(put.mock.calls[0][1]).toMatchObject({
      expectedVersion: 4,
      shipmentIds: [SHIPMENT_ID],
      vehicleTypeIds: expect.arrayContaining([VEHICLE_TYPE_ID, OTHER_TYPE_ID]),
    });
    expect(post).toHaveBeenCalledTimes(1);
    // Version của bản lưu (9), không phải bản đã tải trước đó (4)
    expect(post.mock.calls[0]).toEqual([`${PATH}/calculation`, { expectedVersion: SAVED_VERSION }]);
    expect(put.mock.invocationCallOrder[0]).toBeLessThan(post.mock.invocationCallOrder[0]);
    expect(onNotice).toHaveBeenLastCalledWith(null);
  });

  it("shows the button as pending from the save until the calculation ends, without a gap between the two", async () => {
    const user = userEvent.setup();
    const { put, post, onClose } = renderDialog();
    const dialog = await openReady();
    let finishSave: () => void = () => {};
    let finishCalc: () => void = () => {};
    const saved = { ...planFixture(), status: "DRAFT", version: SAVED_VERSION };
    put.mockImplementationOnce(
      () => new Promise((resolve) => (finishSave = () => resolve({ data: saved }))),
    );
    post.mockImplementationOnce(
      () =>
        new Promise(
          (resolve) =>
            (finishCalc = () =>
              resolve({ data: { ...planFixture(), version: SAVED_VERSION + 1 } })),
        ),
    );
    await user.click(submitButton(dialog));
    await waitFor(() => expect(submitButton(dialog)).toHaveTextContent(D.confirming));
    expect(submitButton(dialog)).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Huỷ" })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
    finishSave();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    // Đang tính: vẫn chờ, chưa đóng
    expect(submitButton(dialog)).toBeDisabled();
    expect(submitButton(dialog)).toHaveTextContent(D.confirming);
    expect(onClose).not.toHaveBeenCalled();
    finishCalc();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("calculation fails: the saved inputs stay (one PUT), the dialog closes and the page notice carries the error", async () => {
    const user = userEvent.setup();
    const { put, post, onClose, onNotice } = renderDialog();
    const failure = new ApiError(409, "LOAD_PLAN_EMPTY", "empty");
    post.mockRejectedValueOnce(failure);
    const dialog = await openReady();
    await user.click(submitButton(dialog));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledTimes(1);
    expect(onNotice).toHaveBeenLastCalledWith(D.calcFailed(loadPlanErrorMessage(failure)));
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("save fails: the dialog stays open with the error, nothing is calculated, and it can be retried", async () => {
    const user = userEvent.setup();
    const { put, post, onClose, onNotice } = renderDialog();
    put.mockRejectedValueOnce(new ApiError(409, "OPTIMISTIC_LOCK", "changed"));
    const dialog = await openReady();
    await user.click(submitButton(dialog));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(ERRORS.OPTIMISTIC_LOCK);
    expect(post).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(onNotice).not.toHaveBeenCalled();
    expect(submitButton(dialog)).toBeEnabled();
    await user.click(submitButton(dialog));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledTimes(2);
    expect(post).toHaveBeenCalledTimes(1);
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("no shipment selected: nothing is sent", async () => {
    const user = userEvent.setup();
    const { put, post, onClose } = renderDialog();
    const dialog = await openReady();
    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(candidateFixture().code) }),
    );
    await user.click(submitButton(dialog));
    expect(await within(dialog).findByRole("alert")).toBeInTheDocument();
    expect(put).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("EditInputsDialog — kế hoạch đã có xe: chỉ tính ra kết quả chưa lưu (XEP-THU)", () => {
  const CALC = D.calculate;
  const calcButton = (dialog: HTMLElement) =>
    within(dialog).getByRole("button", { name: new RegExp(`${CALC}|${D.calculating}`) });

  it("the submit button says 'Tính xếp xe' (not 'Lưu và tính lại xe') and nothing is saved: no PUT, no /calculation", async () => {
    const user = userEvent.setup();
    const { put, post, preview, onClose } = renderDialog(planFixture());
    const dialog = await openReady();
    expect(within(dialog).queryByRole("button", { name: D.confirm })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole("checkbox", { name: "Xe tải 2,5 tấn" }));
    await user.click(calcButton(dialog));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(preview.previewInputs).toHaveBeenCalledTimes(1);
    expect(preview.previewInputs.mock.calls[0][0]).toMatchObject({
      shipmentIds: [SHIPMENT_ID],
      selectionMode: "SINGLE_TYPE",
      vehicleTypeIds: expect.arrayContaining([VEHICLE_TYPE_ID, OTHER_TYPE_ID]),
    });
    expect(put).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it("a refusal stays in the dialog (choice kept, button usable); no shipment selected sends nothing", async () => {
    const user = userEvent.setup();
    const { preview, onClose, put } = renderDialog(planFixture());
    preview.previewInputs.mockResolvedValueOnce(ERRORS.VEHICLE_TYPE_INACTIVE);
    const dialog = await openReady();
    await user.click(calcButton(dialog));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      ERRORS.VEHICLE_TYPE_INACTIVE,
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(calcButton(dialog)).toBeEnabled();
    await user.click(
      within(dialog).getByRole("checkbox", { name: new RegExp(candidateFixture().code) }),
    );
    preview.previewInputs.mockClear();
    await user.click(calcButton(dialog));
    expect(preview.previewInputs).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
});
