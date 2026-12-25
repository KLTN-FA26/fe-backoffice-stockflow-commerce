import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS, REPRINT_REASON_LABELS, SAMPLE_SKU_LABELS } from "@/constants";

import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";

import { PRODUCTION_ACTORS, productionOrder } from "../__fixtures__/production-order";
import {
  SKU_LINES,
  reprintRequestedRounds,
  sampleRound,
  sampleRounds,
  skuLine,
  skuMedia,
} from "../__fixtures__/sample-rounds";
import { ActionsCard } from "../components/detail/ActionsCard";
import { SampleRoundsCard } from "../components/sample/SampleRoundsCard";
import { NO_PRODUCTION_ORDER_ACTIONS } from "../lifecycle";

import type { SampleRounds } from "../sample-schemas";

vi.mock("@/lib/api/direct-upload", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/direct-upload")>()),
  uploadFileDirect: vi.fn(async ({ file }: { file: File }) => `upload-${file.name}`),
}));

const S = PRODUCTION_LABELS.sample;
const K = SAMPLE_SKU_LABELS;
const order = productionOrder();
const URL = `/production-orders/${order.id}/sample-rounds`;
const ADD_URL = `${URL}/round-1/media`;
const TEE = `${SKU_LINES[0].sku} · ${SKU_LINES[0].name}`;
const CUP = `${SKU_LINES[1].sku} · ${SKU_LINES[1].name}`;
const jpg = (name: string) => new File(["x"], name, { type: "image/jpeg" });

function setup(view: SampleRounds) {
  const current = { ...order, status: view.status };
  const spies = mockProductionApi(PRODUCTION_ACTORS.coordinator, {
    get: { [URL]: () => view },
    post: { [URL]: () => view, [ADD_URL]: () => view },
  });
  renderProductionScreen(
    <>
      <ActionsCard order={current} actions={NO_PRODUCTION_ORDER_ACTIONS} />
      <SampleRoundsCard order={current} />
    </>,
  );
  return spies;
}

async function pick(user: ReturnType<typeof userEvent.setup>, combobox: string, option: string) {
  await user.click(screen.getByRole("combobox", { name: combobox }));
  await user.click(await screen.findByRole("option", { name: option }));
}

beforeEach(() => {
  vi.stubGlobal(
    "URL",
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:sample"), revokeObjectURL: vi.fn() }),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("mẫu in theo SKU (D137)", () => {
  it("vòng 1: mỗi tệp chọn SKU (gán tất cả rồi sửa một tệp) → gửi productionOrderLineIds đúng thứ tự", async () => {
    const user = userEvent.setup();
    const { post } = setup(
      sampleRounds({
        status: "ACCEPTED",
        waitingRoundId: null,
        countedRounds: 0,
        rounds: [],
        lines: [skuLine(0, "NOT_SHOWN"), skuLine(1, "NOT_SHOWN")],
      }),
    );
    expect(await screen.findByText(K.nextFirst(2))).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: S.openRound(1) }));
    const dialog = await screen.findByRole("dialog");
    await user.upload(within(dialog).getByLabelText(new RegExp(S.files)), [
      jpg("a.jpg"),
      jpg("b.jpg"),
    ]);
    const submit = within(dialog).getByRole("button", { name: S.submitOpen });
    expect(submit).toBeDisabled();
    expect(within(dialog).getByText(K.missingSku)).toBeInTheDocument();
    await pick(user, K.assignAll, CUP);
    await pick(user, K.skuField("a.jpg"), TEE);
    expect(within(dialog).queryByText(K.missingSku)).toBeNull();
    await user.click(submit);
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(URL, {
        uploadIds: ["upload-a.jpg", "upload-b.jpg"],
        productionOrderLineIds: ["line-1", "line-2"],
      }),
    );
  });

  it("vòng xem theo SKU: câu trả lời từng SKU, ghi chú, 'Ảnh chung' một lần; tóm tắt nói việc tiếp theo", async () => {
    setup(reprintRequestedRounds());
    expect(await screen.findByText(K.nextReprint(2, 1))).toBeInTheDocument();
    const cup = screen.getByRole("region", { name: K.skuMedia(SKU_LINES[1].sku) });
    expect(within(cup).getByText(K.answerReprint)).toBeInTheDocument();
    expect(within(cup).getByText(/Logo lệch trái/)).toBeInTheDocument();
    expect(within(cup).getByText("media-cup.jpg")).toBeInTheDocument();
    expect(within(cup).queryByText("media-common.jpg")).toBeNull();
    const tee = screen.getByRole("region", { name: K.skuMedia(SKU_LINES[0].sku) });
    expect(within(tee).getByText(K.answerApproved)).toBeInTheDocument();
    const common = screen.getByRole("region", { name: K.commonMedia });
    expect(within(common).getByText("media-common.jpg")).toBeInTheDocument();
    expect(screen.getByText(K.approvedIn(1))).toBeInTheDocument();
  });

  it("vòng in lại chỉ gồm SKU khách gửi trả: SKU gắn sẵn, gửi đúng dòng đó", async () => {
    const user = userEvent.setup();
    const { post } = setup(reprintRequestedRounds());
    await user.click(await screen.findByRole("button", { name: S.openRound(2) }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(K.reprintOnly(CUP))).toBeInTheDocument();
    await user.upload(within(dialog).getByLabelText(new RegExp(S.files)), jpg("v2.jpg"));
    expect(within(dialog).getByText(K.fixedSku(CUP))).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox", { name: K.skuField("v2.jpg") })).toBeNull();
    await user.click(within(dialog).getByLabelText(new RegExp(REPRINT_REASON_LABELS.PRINT_DEFECT)));
    await user.click(within(dialog).getByRole("button", { name: S.submitOpen }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(URL, {
        uploadIds: ["upload-v2.jpg"],
        productionOrderLineIds: ["line-2"],
        reprintReason: "PRINT_DEFECT",
      }),
    );
  });

  it("đang chờ khách: chỉ ghi ở đầu vòng, không lặp lại ở tóm tắt và dưới từng SKU", async () => {
    const tee = skuMedia("m-tee", "line-1");
    const cup = skuMedia("m-cup", "line-2");
    setup(
      sampleRounds({
        rounds: [
          sampleRound({
            media: [tee, cup],
            skus: [
              { ...SKU_LINES[0], media: [tee] },
              { ...SKU_LINES[1], media: [cup] },
            ],
          }),
        ],
        lines: [skuLine(0, "PENDING"), skuLine(1, "PENDING")],
      }),
    );
    expect(await screen.findByText(S.waiting)).toBeInTheDocument();
    expect(screen.getAllByText(/chờ khách/i)).toHaveLength(1);
    expect(screen.queryByRole("region", { name: K.summaryTitle })).toBeNull();
  });

  it("thêm tệp cho vòng đang chờ: chỉ SKU khách chưa trả lời", async () => {
    const user = userEvent.setup();
    const tee = skuMedia("m-tee", "line-1");
    const cup = skuMedia("m-cup", "line-2");
    const { post } = setup(
      sampleRounds({
        rounds: [
          sampleRound({
            media: [tee, cup],
            skus: [
              { ...SKU_LINES[0], answer: "APPROVED", media: [tee] },
              { ...SKU_LINES[1], media: [cup] },
            ],
          }),
        ],
        lines: [skuLine(0, "APPROVED", 1), skuLine(1, "PENDING")],
      }),
    );
    await user.click(await screen.findByRole("button", { name: S.addMedia }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(K.addOnly(CUP))).toBeInTheDocument();
    await user.upload(within(dialog).getByLabelText(new RegExp(S.files)), jpg("them.jpg"));
    await user.click(within(dialog).getByRole("button", { name: S.submitAdd }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(ADD_URL, {
        uploadIds: ["upload-them.jpg"],
        productionOrderLineIds: ["line-2"],
      }),
    );
  });
});
