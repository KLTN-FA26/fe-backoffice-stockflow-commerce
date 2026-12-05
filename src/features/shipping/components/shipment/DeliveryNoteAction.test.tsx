import { useState } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SHIPPING_ERROR_MESSAGES as ERR, UI_LABELS } from "@/constants";
import { ApiError } from "@/lib/api/error";

import { apiShipment } from "../../__fixtures__/load";
import {
  SHIPPING_ACTORS as ACTORS,
  mockShippingApi,
  renderShippingScreen,
} from "../../__fixtures__/render";
import { DeliveryNoteAction } from "./DeliveryNoteAction";

import type { ShipmentRow } from "../../types";
import type { TestActor } from "../../__fixtures__/render";

const L = UI_LABELS.shipping.shipment.deliveryNote;
const URL_NOTE = "/fulfillment/shipments/shp-1/delivery-note";
let opened: string[];

beforeEach(() => {
  opened = [];
  URL.createObjectURL = vi.fn(() => "blob:note");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(window, "open").mockImplementation((url) => {
    opened.push(`${String(url)}`);
    return window;
  });
});
afterEach(() => vi.restoreAllMocks());

/** Trang nhận lỗi qua `onError` và hiện dưới hàng nút (menu đã đóng nên mục không tự hiện lỗi). */
function Harness({ shipment }: { shipment: ShipmentRow }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <DeliveryNoteAction shipment={shipment} onError={setError} />
      {error && <p role="alert">{error}</p>}
    </>
  );
}

function render(actor: TestActor, patch: Partial<ShipmentRow> = {}, handler?: () => unknown) {
  const spies = mockShippingApi(actor, {
    get: { [URL_NOTE]: handler ?? (() => new Blob(["%PDF"], { type: "application/pdf" })) },
  });
  renderShippingScreen(<Harness shipment={apiShipment(patch).shipment} />);
  return spies;
}

describe("DeliveryNoteAction", () => {
  it("fetches the PDF as a blob and opens it in a new tab (no download, no same-tab navigation)", async () => {
    const user = userEvent.setup();
    const { get } = render(ACTORS.viewOnly, { status: "HANDED_OVER" });
    await user.click(await screen.findByRole("button", { name: L.button }));
    await waitFor(() => expect(opened).toEqual(["blob:note"]));
    expect(window.open).toHaveBeenCalledWith("blob:note", "_blank", "noopener,noreferrer");
    const call = get.mock.calls.find(([url]) => url === URL_NOTE);
    expect(call?.[1]).toMatchObject({ responseType: "blob" });
  });

  it("reports a Vietnamese error to the page when the BE refuses", async () => {
    const user = userEvent.setup();
    render(ACTORS.viewOnly, { status: "HANDED_OVER" }, () => {
      throw new ApiError(409, "SHIPMENT_STATE_CONFLICT", "en");
    });
    await user.click(await screen.findByRole("button", { name: L.button }));
    expect(await screen.findByRole("alert")).toHaveTextContent(ERR.SHIPMENT_STATE_CONFLICT);
    expect(opened).toEqual([]);
    expect(screen.getByRole("button", { name: L.button })).toBeEnabled();
  });

  it("'Tải PDF biên bản' saves the file under a name built from the shipment code, without opening a tab", async () => {
    const user = userEvent.setup();
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    const spies = mockShippingApi(ACTORS.viewOnly, {
      get: { [URL_NOTE]: () => new Blob(["%PDF"], { type: "application/pdf" }) },
    });
    renderShippingScreen(
      <DeliveryNoteAction
        shipment={apiShipment({ status: "HANDED_OVER" }).shipment}
        onError={() => {}}
        mode="download"
      />,
    );
    await user.click(await screen.findByRole("button", { name: L.download }));
    await waitFor(() => expect(names).toEqual(["bien-ban-giao-nhan-SO-1-S1.pdf"]));
    expect(opened).toEqual([]);
    expect(spies.get).toHaveBeenCalled();
  });

  it("is labelled 'Xem PDF biên bản' (view) and 'Tải PDF biên bản' (download)", () => {
    expect(L.button).toBe("Xem PDF biên bản");
    expect(L.download).toBe("Tải PDF biên bản");
  });

  it("is hidden without fulfillment-shipments:READ", async () => {
    render(ACTORS.noAccess);
    expect(screen.queryByRole("button", { name: L.button })).not.toBeInTheDocument();
  });

  it("is hidden for a cancelled shipment", async () => {
    render(ACTORS.viewOnly, { status: "CANCELLED" });
    expect(screen.queryByRole("button", { name: L.button })).not.toBeInTheDocument();
  });
});
