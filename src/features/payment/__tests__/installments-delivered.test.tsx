/**
 * Đợt thanh toán × đợt giao (HOP-DONG-API-2 §C6 BS3, E-BO8): nhãn "Đợt giao N: đã giao ngày X" / "chưa giao" từ
 * `deliveryBatchId` + `deliveryBatchDeliveredAt`, và nút lọc sẵn "Đã giao, chưa thu" = `milestone=AFTER_DELIVERY&owing=true`
 * trên URL. Mốc mới `ADDRESS_CHANGE_FEE` (§C3.1) có nhãn và là khoản phí.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bePage } from "@/test/api-screen";
import "@/test/jsdom-popover";

import { InstallmentList } from "..";
import { installmentDtoSchema } from "../schemas";
import { deliveryBatchLabel, installmentMilestoneLabel, isFeeInstallment } from "../selectors";
import {
  ACCOUNTANT_GRANTS,
  installmentJson,
  mockPaymentApi,
  renderPaymentScreen,
} from "../__fixtures__/screen";

import type { UrlUpdateEvent } from "nuqs/adapters/testing";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const BATCH_ID = "b1b1b1b1-0000-4000-8000-000000000001";

describe("deliveryBatchLabel — đợt giao đã giao chưa (§C6 BS3)", () => {
  it("đã giao → 'Đợt giao N: đã giao ngày X' (ngày theo giờ Việt Nam)", () => {
    expect(
      deliveryBatchLabel({
        deliveryBatchSeq: 2,
        deliveryBatchId: BATCH_ID,
        deliveryBatchDeliveredAt: "2026-11-20T18:30:00Z",
      }),
    ).toBe("Đợt giao 2: đã giao ngày 21/11/2026");
  });

  it("BE gửi đợt giao mà chưa có ngày giao → 'Đợt giao N: chưa giao'", () => {
    expect(deliveryBatchLabel({ deliveryBatchSeq: 2, deliveryBatchId: BATCH_ID })).toBe(
      "Đợt giao 2: chưa giao",
    );
  });

  it("đợt giao đã đóng mà chưa từng giao (deliveryBatchClosed) → 'Đợt giao N: đã đóng, không giao', không phải 'chưa giao'", () => {
    expect(
      deliveryBatchLabel({
        deliveryBatchSeq: 2,
        deliveryBatchId: BATCH_ID,
        deliveryBatchClosed: true,
      }),
    ).toBe("Đợt giao 2: đã đóng, không giao");
    expect(
      deliveryBatchLabel({
        deliveryBatchSeq: 2,
        deliveryBatchId: BATCH_ID,
        deliveryBatchClosed: false,
      }),
    ).toBe("Đợt giao 2: chưa giao");
  });

  it("BE cũ (không có deliveryBatchId) → chỉ 'Đợt giao N', không đoán 'chưa giao'; không gắn → 'Không gắn đợt giao'", () => {
    expect(deliveryBatchLabel({ deliveryBatchSeq: 2 })).toBe("Đợt giao 2");
    expect(deliveryBatchLabel({ deliveryBatchSeq: null })).toBe("Không gắn đợt giao");
  });

  it("schema đọc deliveryBatchId / deliveryBatchDeliveredAt; vắng vẫn parse", () => {
    const parsed = installmentDtoSchema.parse(
      installmentJson({
        deliveryBatchId: BATCH_ID,
        deliveryBatchDeliveredAt: "2026-11-20T03:00:00Z",
      }),
    );
    expect(parsed.deliveryBatchId).toBe(BATCH_ID);
    expect(parsed.deliveryBatchDeliveredAt).toBe("2026-11-20T03:00:00Z");
    expect(installmentDtoSchema.parse(installmentJson()).deliveryBatchId).toBeUndefined();
  });

  it("schema nhận deliveryBatchClosed (trường thêm của BE, tuỳ chọn) và giữ nó, không lọc bỏ", () => {
    const parsed = installmentDtoSchema.parse(
      installmentJson({ deliveryBatchId: BATCH_ID, deliveryBatchClosed: true }),
    );
    expect(parsed.deliveryBatchClosed).toBe(true);
    expect(installmentDtoSchema.parse(installmentJson()).deliveryBatchClosed).toBeUndefined();
  });
});

describe("Mốc ADDRESS_CHANGE_FEE (§C3.1)", () => {
  it("có nhãn 'Phụ phí đổi địa điểm giao', là khoản phí, không thành 'Không rõ'", () => {
    const parsed = installmentDtoSchema.parse(installmentJson({ milestone: "ADDRESS_CHANGE_FEE" }));
    expect(parsed.milestone).toBe("ADDRESS_CHANGE_FEE");
    expect(installmentMilestoneLabel(parsed)).toBe("Phụ phí đổi địa điểm giao");
    expect(isFeeInstallment(parsed)).toBe(true);
  });
});

describe("Danh sách đợt thanh toán — đã giao, chưa thu (E-BO8)", () => {
  const afterDelivery = installmentJson({
    installmentId: "inst-4",
    seq: 4,
    name: "Còn lại sau giao",
    milestone: "AFTER_DELIVERY",
    deliveryBatchSeq: 1,
    deliveryBatchId: BATCH_ID,
    deliveryBatchDeliveredAt: "2026-11-20T03:00:00Z",
  });
  const tableCalls = (get: { mock: { calls: unknown[][] } }) =>
    get.mock.calls
      .filter((call) => call[0] === "/installments")
      .map((call) => (call[1] as { params: URLSearchParams }).params)
      .filter((params) => params.get("size") !== "1");

  it("cột 'Đợt giao' nêu đợt giao đã giao ngày nào", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/installments": () => bePage([afterDelivery]) } });
    renderPaymentScreen(<InstallmentList />);
    const row = (await screen.findAllByText("HD-20261108-000013-1"))[0]?.closest("tr");
    expect(row).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await userEvent.click(await screen.findByRole("option", { name: "Đợt giao" }));
    expect(
      await within(row as HTMLElement).findByText("Đợt giao 1: đã giao ngày 20/11/2026"),
    ).toBeInTheDocument();
  });

  it("cột 'Đợt giao' của đợt gắn đợt giao đã đóng không giao → 'đã đóng, không giao'", async () => {
    const closed = installmentJson({
      installmentId: "inst-5",
      seq: 5,
      name: "Còn lại sau giao đợt 2",
      milestone: "AFTER_DELIVERY",
      deliveryBatchSeq: 2,
      deliveryBatchId: "b1b1b1b1-0000-4000-8000-000000000002",
      deliveryBatchClosed: true,
    });
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/installments": () => bePage([closed]) } });
    renderPaymentScreen(<InstallmentList />);
    const row = (await screen.findAllByText("HD-20261108-000013-1"))[0]?.closest("tr");
    expect(row).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Chọn cột hiển thị" }));
    await userEvent.click(await screen.findByRole("option", { name: "Đợt giao" }));
    expect(
      await within(row as HTMLElement).findByText("Đợt giao 2: đã đóng, không giao"),
    ).toBeInTheDocument();
    expect(within(row as HTMLElement).queryByText(/chưa giao/)).toBeNull();
  });

  it("bấm 'Đã giao, chưa thu' → URL milestone=AFTER_DELIVERY&owing=true, gọi BE đúng hai bộ lọc; bấm lại thì bỏ", async () => {
    const { get } = mockPaymentApi(ACCOUNTANT_GRANTS, {
      get: { "/installments": () => bePage([afterDelivery]) },
    });
    const updates: UrlUpdateEvent[] = [];
    renderPaymentScreen(<InstallmentList />, "", (event) => updates.push(event));
    const preset = await screen.findByRole("button", { name: /Đã giao, chưa thu/ });
    expect(preset).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(preset);
    await waitFor(() => {
      const last = updates.at(-1)?.searchParams;
      expect(last?.get("milestone")).toBe("AFTER_DELIVERY");
      expect(last?.get("owing")).toBe("true");
    });
    expect(preset).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => {
      const params = tableCalls(get).at(-1);
      expect(params?.get("milestone")).toBe("AFTER_DELIVERY");
      expect(params?.get("owing")).toBe("true");
    });

    await userEvent.click(preset);
    await waitFor(() => {
      const last = updates.at(-1)?.searchParams;
      expect(last?.get("milestone")).toBeNull();
      expect(last?.get("owing")).toBeNull();
    });
  });

  it("mở từ link ?milestone=AFTER_DELIVERY&owing=true → nút đang bật", async () => {
    mockPaymentApi(ACCOUNTANT_GRANTS, { get: { "/installments": () => bePage([afterDelivery]) } });
    renderPaymentScreen(<InstallmentList />, "?milestone=AFTER_DELIVERY&owing=true");
    expect(await screen.findByRole("button", { name: /Đã giao, chưa thu/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
