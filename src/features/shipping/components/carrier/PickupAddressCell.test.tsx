import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import "@/test/jsdom-popover";

import { ADDRESS_SUGGESTION_LABELS as L } from "@/constants";
import { api } from "@/lib/api/client";

import { emptyPickupPointRow, pickupPointBodies } from "@/features/shipping/carrier-pickup-rows";

import { PickupAddressCell } from "./PickupAddressCell";

import type { PickupPointBody } from "@/features/shipping/carrier-config-schemas";
import type { PickupPointRow } from "@/features/shipping/carrier-pickup-rows";

const can = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useCan: () => can.allowed,
}));

const PICKED = "KCN Quang Minh, Mê Linh, Hà Nội";
const LABEL = "Địa chỉ lấy hàng 1";
const SETTLE_MS = 400;

/** Một dòng điểm lấy hàng như bảng giữ (setRows / updateRows) — thân gửi đọc từ dòng hiện tại. */
function Row({ address, onRow }: { address: string; onRow: (row: PickupPointRow) => void }) {
  const [row, setRow] = useState<PickupPointRow>({
    ...emptyPickupPointRow(),
    warehouseId: "wh-1",
    provinceCode: "79",
    address,
  });
  onRow(row);
  return (
    <table>
      <tbody>
        <tr>
          <PickupAddressCell
            row={row}
            label={LABEL}
            placeholder=""
            maxLength={500}
            setRow={setRow}
            updateRow={(change) => setRow((current) => change(current))}
          />
        </tr>
      </tbody>
    </table>
  );
}

/** Render một dòng; `body()` trả thân PUT của dòng hiện tại. */
function renderRow(address = "") {
  let latest: PickupPointRow | undefined;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Row address={address} onRow={(row) => (latest = row)} />
    </QueryClientProvider>,
  );
  return {
    body(): PickupPointBody {
      if (!latest) throw new Error("row not rendered");
      const [body] = pickupPointBodies([latest]);
      return body;
    },
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, SETTLE_MS));

let get: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  can.allowed = true;
  get = vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/geo/address-suggestions")
      return { data: [{ placeId: "p1/a==", description: PICKED }] };
    if (url === "/geo/address-suggestions/place")
      return {
        data: { formattedAddress: PICKED, lat: 21.180561, lng: 105.76239, provinceName: "Hà Nội" },
      };
    return { data: null };
  });
  // danh mục tỉnh (vn-divisions) gọi fetch, không qua api
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify([{ code: 1, name: "Thành phố Hà Nội", codename: "ha_noi" }])),
  );
});
afterEach(() => vi.restoreAllMocks());

const suggestionCalls = () =>
  get.mock.calls.filter((call: unknown[]) => call[0] === "/geo/address-suggestions");

describe("ô địa chỉ lấy hàng (09 BR-29, 18 BR-13)", () => {
  it("dưới 3 ký tự không hỏi BE; từ 3 ký tự hỏi một lần sau khi ngừng gõ", async () => {
    const user = userEvent.setup();
    renderRow();
    const box = screen.getByRole("combobox", { name: LABEL });
    await user.type(box, "KC");
    await settle();
    expect(suggestionCalls()).toHaveLength(0);

    await user.type(box, "N Quang");
    expect(await screen.findByRole("option", { name: PICKED })).toBeInTheDocument();
    expect(suggestionCalls()).toHaveLength(1);
    expect(suggestionCalls()[0][1]).toMatchObject({ params: { q: "KCN Quang" } });
  });

  it("chọn gợi ý → thân gửi có lat/lng/GOONG; không hỏi lại gợi ý cho chữ vừa chọn; gõ lại → hết toạ độ", async () => {
    const user = userEvent.setup();
    const row = renderRow();
    const box = screen.getByRole("combobox", { name: LABEL });
    await user.type(box, "KCN Quang");
    await user.click(await screen.findByRole("option", { name: PICKED }));

    await waitFor(() => expect(screen.getByText(L.located)).toBeInTheDocument());
    expect(row.body()).toMatchObject({
      address: PICKED,
      latitude: 21.180561,
      longitude: 105.76239,
      geoSource: "GOONG",
      // "Hà Nội" không khớp nguyên tên "Thành phố Hà Nội" → giữ tỉnh đã chọn
      provinceCode: "79",
    });
    await settle();
    expect(suggestionCalls()).toHaveLength(1);

    await user.type(box, " lô 3");
    expect(screen.getByText(L.notLocated)).toBeInTheDocument();
    expect(row.body().address).toBe(`${PICKED} lô 3`);
    expect(row.body()).not.toHaveProperty("latitude");
  });

  it("mở bảng với địa chỉ đã lưu (gõ tay, chưa có toạ độ): chưa gõ thì không hỏi gợi ý — không tốn lượt Goong", async () => {
    const saved = "Lô CN3 KCN Quang Minh, Mê Linh";
    renderRow(saved);
    await settle();
    // Chỉ xét lời gọi cho chính địa chỉ đã lưu: một lời gọi trễ của test trước (máy chậm) không làm test này sai
    expect(
      suggestionCalls().filter((call: unknown[]) => JSON.stringify(call[1]).includes(saved)),
    ).toHaveLength(0);
    expect(screen.getByText(L.notLocated)).toBeInTheDocument();
  });

  it("không có quyền gợi ý → ô nhập thường, không gọi BE, không báo lỗi", async () => {
    can.allowed = false;
    const user = userEvent.setup();
    const row = renderRow();
    await user.type(screen.getByRole("combobox", { name: LABEL }), "KCN Quang Minh");
    await settle();
    expect(suggestionCalls()).toHaveLength(0);
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(row.body()).toMatchObject({ address: "KCN Quang Minh" });
  });
});
