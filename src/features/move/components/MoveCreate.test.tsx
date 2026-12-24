import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { MOVE_API, MOVE_ERROR_MESSAGES, MOVE_LABELS, MOVE_MESSAGES } from "@/constants/move";
import {
  INVENTORY_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
} from "@/constants/permissions";

import { useMyPermissions } from "@/lib/auth";

import {
  failure,
  MOVE_TAB_WAREHOUSE,
  moveEndpoint,
  movePermissions,
  renderMove,
  setMoveTestActor,
} from "../test-support";
import { MoveCreate } from "./MoveCreate";
import { MoveCreatePage } from "./MoveCreatePage";

import type { DestinationMap, DestinationMapProps } from "./destination-map";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/admin/warehouse-map/HCM/moves/create",
  useSearchParams: () => new URLSearchParams(),
}));

const server = setupServer();
const moveUrl = moveEndpoint(MOVE_API.move);
const cartonUrl = moveEndpoint("/inventory/stock-packages/:lpn");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const stockUpdate = INVENTORY_PERMISSIONS.stockUpdate;
const cartonRead = STOCK_PACKAGE_PERMISSIONS.read;

const LPN_1 = "LPN-20261109-000001";
const LPN_2 = "LPN-20261109-000002";

/** BE `StockPackageDetailResponse` của một thùng trong kho HCM. */
function carton(lpn: string, patch: Record<string, unknown> = {}) {
  return {
    lpn,
    sku: "SOFA-3S-GREY",
    unitOfMeasure: "CARTON",
    nominalQty: 10,
    countedAt: "2026-11-10T02:00:00Z",
    lotNumber: "LOT-7",
    onHand: 10,
    reserved: 0,
    status: "IN_STOCK",
    locationCode: "HCM-A01-1-A",
    contents: [],
    ...patch,
  };
}

/** GET /inventory/stock-packages/{lpn}: thùng theo bảng, LPN lạ → 404. */
function cartons(table: Record<string, Record<string, unknown>>) {
  return http.get(cartonUrl, ({ params }) => {
    const found = table[String(params.lpn)];
    return found
      ? HttpResponse.json({ success: true, data: found })
      : failure(404, "STOCK_PACKAGE_NOT_FOUND");
  });
}

/** GET /inventory/stock-packages (lựa chọn của ô LPN): trả `items`, ghi lại `q` của từng lần hỏi. */
function cartonOptions(items: Record<string, unknown>[] = [], asked: (string | null)[] = []) {
  return http.get(moveEndpoint("/inventory/stock-packages"), ({ request }) => {
    asked.push(new URL(request.url).searchParams.get("q"));
    return HttpResponse.json({ success: true, data: { items, totalElements: items.length } });
  });
}

function moved(body: Record<string, unknown>) {
  const lpns = Array.isArray(body.lpns) ? body.lpns : [];
  return HttpResponse.json(
    {
      success: true,
      data: lpns.map((lpn) => ({
        lpn,
        sku: "SOFA-3S-GREY",
        unitOfMeasure: "CARTON",
        quantity: 10,
        locationCode: body.toLocation,
        status: "IN_STOCK",
      })),
    },
    { status: 201 },
  );
}

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
beforeEach(() => {
  localStorage.clear();
  setMoveTestActor();
  server.use(
    // Danh sách thùng cho ô LPN (mặc định rỗng — nhập tay "Dùng LPN …")
    cartonOptions(),
    movePermissions([stockUpdate, cartonRead]),
    cartons({ [LPN_1]: carton(LPN_1), [LPN_2]: carton(LPN_2, { locationCode: "HCM-A01-1-B" }) }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

const submit = () => screen.getByRole("button", { name: MOVE_LABELS.submit });
/** Ô LPN của dòng trống cuối bảng (combobox). */
const lpnInputs = () => screen.queryAllByPlaceholderText(MOVE_LABELS.lpnPick);
/** Dòng có thùng = dòng có radio chọn cho bản đồ (dòng trống không có). */
const cartonRows = () => screen.queryAllByRole("radio");
const destination = (lpn: string) =>
  screen.getByRole("combobox", { name: MOVE_LABELS.toLocationFor(lpn) });
/** Dòng của bảng lệnh có LPN này. */
const row = (lpn: string) => {
  const found = screen.getByText(lpn).closest("tr");
  if (!found) throw new Error(`no row for ${lpn}`);
  return found;
};

/** Trang tạo lệnh di chuyển (`moves/create`): bảng lệnh, mỗi dòng một thùng + một đích; luôn có sẵn một dòng trống. */
async function openMove(destinationMap?: DestinationMap) {
  renderMove(<MoveCreatePage destinationMap={destinationMap} />);
  await screen.findByPlaceholderText(MOVE_LABELS.lpnPick);
}

/** Nhập tay một LPN vào dòng trống (bấm "+" nếu chưa có), chọn "Dùng LPN …". */
async function scan(lpn: string) {
  if (lpnInputs().length === 0)
    await userEvent.click(screen.getByRole("button", { name: MOVE_LABELS.addRow }));
  const input = lpnInputs().at(-1);
  if (!input) throw new Error("no empty LPN row");
  await userEvent.type(input, lpn);
  await userEvent.click(
    await screen.findByRole("option", { name: MOVE_LABELS.lpnUse(lpn.trim().toUpperCase()) }),
  );
}

async function scanAll(lpns: string[]) {
  for (const lpn of lpns) {
    await scan(lpn);
    await screen.findByText(lpn);
  }
}

async function setTo(lpn: string, code: string) {
  await userEvent.clear(destination(lpn));
  if (code) await userEvent.type(destination(lpn), code);
  await userEvent.keyboard("{Escape}");
}

function recordMoves(reply: (body: Record<string, unknown>) => Response = moved) {
  const sent: Record<string, unknown>[] = [];
  server.use(
    http.post(moveUrl, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(body);
      return reply(body);
    }),
  );
  return sent;
}

function PermissionsReady() {
  return useMyPermissions().isPending ? null : <p>permissions-ready</p>;
}

describe("move form — permission gate", () => {
  it("has no create button without the BE guard permission (inventory-stock-items:UPDATE)", async () => {
    server.use(movePermissions([INVENTORY_PERMISSIONS.movementRead, cartonRead]));
    renderMove(
      <>
        <MoveCreate />
        <PermissionsReady />
      </>,
    );
    expect(await screen.findByText("permissions-ready")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: MOVE_LABELS.createAria })).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(MOVE_LABELS.lpnPick)).not.toBeInTheDocument();
  });
});

describe("move create — page entry", () => {
  it("nút Tạo mới trên breadcrumb mở trang moves/create của kho trong tab (không còn modal)", async () => {
    renderMove(<MoveCreate />);
    await userEvent.click(await screen.findByRole("button", { name: MOVE_LABELS.createAria }));
    expect(push).toHaveBeenCalledWith(
      `/admin/warehouse-map/${MOVE_TAB_WAREHOUSE.prefix}/moves/create`,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("move form — scan cartons by LPN (docs 11 §4.1)", () => {
  it("each scanned carton is a row: SKU, lot, count, where it is, and its own destination", async () => {
    await openMove();
    expect(cartonRows()).toHaveLength(0);
    await scan(LPN_1.toLowerCase());
    await screen.findByText(LPN_1);
    const line = within(row(LPN_1));
    expect(line.getByText("SOFA-3S-GREY")).toBeInTheDocument();
    expect(line.getByText("LOT-7").parentElement).toHaveTextContent(MOVE_LABELS.lotOf("LOT-7"));
    expect(line.getByText("10")).toBeInTheDocument();
    expect(line.getByText("HCM-A01-1-A")).toBeInTheDocument();
    expect(destination(LPN_1)).toHaveValue("");
    expect(screen.queryByLabelText(/Số lượng/)).not.toBeInTheDocument();
    // Dòng trống đã thành dòng thùng
    expect(lpnInputs()).toHaveLength(0);
  });

  it.each([
    ["held for an order (BR-05)", { reserved: 2 }, MOVE_MESSAGES.held(LPN_1)],
    ["not in stock (BR-04)", { status: "RECEIVING" }, MOVE_MESSAGES.notInStock(LPN_1, "RECEIVING")],
    [
      "in another warehouse (BR-01)",
      { locationCode: "HN-A01-1-A" },
      MOVE_MESSAGES.cartonOtherWarehouse(LPN_1, "HCM"),
    ],
  ])("refuses a carton %s and does not add it", async (_label, patch, message) => {
    server.use(cartons({ [LPN_1]: carton(LPN_1, patch) }));
    await openMove();
    await scan(LPN_1);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: MOVE_LABELS.toLocationFor(LPN_1) })).toBeNull();
    // Bị từ chối → vẫn là dòng trống, lý do dưới ô LPN
    expect(cartonRows()).toHaveLength(0);
    expect(lpnInputs()).toHaveLength(1);
  });

  it("an unknown LPN is not added; the same carton twice stays once", async () => {
    await openMove();
    await scan("LPN-NOPE");
    expect(await screen.findByText(MOVE_MESSAGES.notFound("LPN-NOPE"))).toBeInTheDocument();
    await scanAll([LPN_1]);
    await scan(LPN_1);
    expect(await screen.findByText(MOVE_MESSAGES.duplicate(LPN_1))).toBeInTheDocument();
    expect(
      screen.getAllByRole("combobox", { name: MOVE_LABELS.toLocationFor(LPN_1) }),
    ).toHaveLength(1);
  });

  it("without inventory-stock-packages:READ the LPN is added unchecked, the BE checks it on send", async () => {
    const looked = vi.fn();
    server.use(
      movePermissions([stockUpdate]),
      http.get(cartonUrl, () => {
        looked();
        return failure(500, "UNEXPECTED");
      }),
    );
    await openMove();
    await scan(LPN_1);
    // Thêm thẳng thành dòng (chưa tra) — dòng ghi "chưa tra được thùng"
    await screen.findByText(LPN_1);
    expect(within(row(LPN_1)).getByText(MOVE_LABELS.unverified)).toBeInTheDocument();
    expect(looked).not.toHaveBeenCalled();
  });

  it("removes a row", async () => {
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await userEvent.click(screen.getByRole("button", { name: MOVE_LABELS.remove(LPN_1) }));
    expect(screen.queryByText(LPN_1)).not.toBeInTheDocument();
    expect(screen.getByText(LPN_2)).toBeInTheDocument();
  });
});

describe("move form — one BE move per destination (docs 11 BR-07)", () => {
  it("rows with the same destination go in one move; the moved rows leave the table", async () => {
    const sent = recordMoves();
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "hcm-pack01");
    await setTo(LPN_2, "HCM-PACK01");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    expect(await screen.findByText(MOVE_LABELS.resultSummary(2, "HCM-PACK01"))).toBeInTheDocument();
    expect(sent).toEqual([
      { requestId: expect.stringMatching(UUID), lpns: [LPN_1, LPN_2], toLocation: "HCM-PACK01" },
    ]);
    // Chuyển xong hết → bảng còn lại một dòng trống để nhập tiếp
    expect(cartonRows()).toHaveLength(0);
    expect(lpnInputs()).toHaveLength(1);
  });

  it("two destinations → two moves, each with its own cartons and requestId", async () => {
    const sent = recordMoves();
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "HCM-PACK01");
    await setTo(LPN_2, "HCM-A02-1-A");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    expect(
      await screen.findByText(MOVE_LABELS.resultSummary(1, "HCM-A02-1-A")),
    ).toBeInTheDocument();
    expect(screen.getByText(MOVE_LABELS.resultSummary(1, "HCM-PACK01"))).toBeInTheDocument();
    expect(sent.map(({ lpns, toLocation }) => ({ lpns, toLocation }))).toEqual([
      { lpns: [LPN_1], toLocation: "HCM-PACK01" },
      { lpns: [LPN_2], toLocation: "HCM-A02-1-A" },
    ]);
    expect(sent[0]?.requestId).not.toBe(sent[1]?.requestId);
  });

  it("one destination refused: the others still move, the refused rows stay flagged with the reason", async () => {
    recordMoves((body) =>
      body.toLocation === "HCM-A02-1-A" ? failure(422, "CARTON_DOES_NOT_FIT_BIN") : moved(body),
    );
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "HCM-PACK01");
    await setTo(LPN_2, "HCM-A02-1-A");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    expect(await screen.findByText(MOVE_LABELS.resultSummary(1, "HCM-PACK01"))).toBeInTheDocument();
    expect(
      screen.getByText(MOVE_LABELS.failedGroup(1, "HCM-A02-1-A", MOVE_ERROR_MESSAGES.doesNotFit)),
    ).toBeInTheDocument();
    expect(screen.queryByText(LPN_1)).not.toBeInTheDocument();
    expect(row(LPN_2)).toHaveAttribute("data-flagged", "true");
    expect(within(row(LPN_2)).getByText(MOVE_ERROR_MESSAGES.doesNotFit)).toBeInTheDocument();
    // Đổi đích thì lỗi cũ không còn bám dòng
    await setTo(LPN_2, "HCM-A03-2-B");
    expect(row(LPN_2)).not.toHaveAttribute("data-flagged");
  });

  it("blocks a row whose destination is where the carton is, or outside the tab warehouse, or empty", async () => {
    const sent = recordMoves();
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "HCM-A01-1-A");
    expect(within(row(LPN_1)).getByText(MOVE_MESSAGES.alreadyHere)).toBeInTheDocument();
    expect(submit()).toBeDisabled();
    await setTo(LPN_1, "HN-PACK01");
    expect(within(row(LPN_1)).getByText(MOVE_MESSAGES.otherWarehouse("HCM"))).toBeInTheDocument();
    await setTo(LPN_1, "HCM-PACK01");
    // LPN_2 chưa có đích → chưa gửi được
    expect(submit()).toBeDisabled();
    expect(sent).toEqual([]);
  });

  it("applies one row's destination to every row that has none", async () => {
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "HCM-PACK01");
    await userEvent.click(
      screen.getByRole("button", { name: MOVE_LABELS.applyToEmpty("HCM-PACK01") }),
    );
    expect(destination(LPN_2)).toHaveValue("HCM-PACK01");
    await waitFor(() => expect(submit()).toBeEnabled());
  });

  it("no carton → nothing to send", async () => {
    await openMove();
    expect(submit()).toBeDisabled();
  });
});

describe("move form — BE errors in Vietnamese", () => {
  it.each([
    ["STOCK_PACKAGE_HELD", 409, MOVE_ERROR_MESSAGES.cartonHeld],
    ["STOCK_SLOT_UNDER_COUNT", 409, MOVE_ERROR_MESSAGES.slotUnderCount],
    ["INVALID_STOCK_PACKAGE_TRANSITION", 409, MOVE_ERROR_MESSAGES.cartonNotInStock],
    ["MOVE_ACROSS_WAREHOUSES", 409, MOVE_ERROR_MESSAGES.crossWarehouse],
    ["STAGING_MOVE_NOT_ALLOWED", 409, MOVE_ERROR_MESSAGES.staging],
    ["CARTON_DOES_NOT_FIT_BIN", 422, MOVE_ERROR_MESSAGES.doesNotFit],
    ["OUT_OF_DATA_SCOPE", 403, MOVE_ERROR_MESSAGES.outOfScope],
  ])("%s", async (code, status, message) => {
    server.use(http.post(moveUrl, () => failure(status, code)));
    await openMove();
    await scanAll([LPN_1]);
    await setTo(LPN_1, "HCM-PACK01");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    expect(
      await screen.findByText(MOVE_LABELS.failedGroup(1, "HCM-PACK01", message)),
    ).toBeInTheDocument();
    expect(screen.queryByText(/English server message/)).not.toBeInTheDocument();
    expect(screen.getByText(LPN_1)).toBeInTheDocument();
  });

  it("names the carton the BE named (details.lpn)", async () => {
    server.use(
      http.post(moveUrl, () =>
        HttpResponse.json(
          {
            success: false,
            errorCode: "STOCK_PACKAGE_HELD",
            message: "English server message",
            details: { lpn: LPN_2 },
          },
          { status: 409 },
        ),
      ),
    );
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "HCM-PACK01");
    await setTo(LPN_2, "HCM-PACK01");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    const detail = `${LPN_2}: ${MOVE_ERROR_MESSAGES.cartonHeld}`;
    expect(
      await screen.findByText(MOVE_LABELS.failedGroup(2, "HCM-PACK01", detail)),
    ).toBeInTheDocument();
    expect(row(LPN_2)).toHaveAttribute("data-flagged", "true");
  });
});

describe("move form — idempotency key", () => {
  it("retries an unchanged destination under the same requestId, a changed one under a new one", async () => {
    const sent = recordMoves(() => failure(500, "INTERNAL_ERROR"));
    await openMove();
    await scanAll([LPN_1, LPN_2]);
    await setTo(LPN_1, "HCM-PACK01");
    await setTo(LPN_2, "HCM-PACK01");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    await screen.findByText(MOVE_LABELS.failedTitle);
    await userEvent.click(submit());
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.requestId).toBe(sent[0]?.requestId);

    await userEvent.click(screen.getByRole("button", { name: MOVE_LABELS.remove(LPN_2) }));
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    await waitFor(() => expect(sent).toHaveLength(3));
    expect(sent[2]?.requestId).not.toBe(sent[0]?.requestId);
  });

  it("after IDEMPOTENCY_KEY_REUSED the next send carries a fresh requestId", async () => {
    const sent = recordMoves((body) =>
      sent.length === 1 ? failure(422, "IDEMPOTENCY_KEY_REUSED") : moved(body),
    );
    await openMove();
    await scanAll([LPN_1]);
    await setTo(LPN_1, "HCM-PACK01");
    await waitFor(() => expect(submit()).toBeEnabled());
    await userEvent.click(submit());
    expect(
      await screen.findByText(
        MOVE_LABELS.failedGroup(1, "HCM-PACK01", MOVE_ERROR_MESSAGES.idempotencyReused),
      ),
    ).toBeInTheDocument();
    await userEvent.click(submit());
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]?.requestId).not.toBe(sent[0]?.requestId);
  });
});

describe("move form — destination list (no bin suggestions)", () => {
  it("a row's list: usable places of the tab warehouse, without STAGING or where that carton is", async () => {
    server.use(
      movePermissions([stockUpdate, cartonRead, WAREHOUSE_LOCATION_PERMISSIONS.read]),
      http.get(moveEndpoint(`/warehouses/${MOVE_TAB_WAREHOUSE.id}/layout`), () =>
        HttpResponse.json({
          success: true,
          data: {
            shelves: [
              {
                levels: [
                  {
                    bins: [
                      { locationCode: "HCM-A01-1-A", usable: true },
                      { locationCode: "HCM-A01-1-B", usable: true },
                      { locationCode: "HCM-A01-1-C", usable: false },
                    ],
                  },
                ],
              },
            ],
            areas: [
              { locationCode: "HCM-PACK01", usable: true, type: "PACKING" },
              { locationCode: "HCM-STG01", usable: true, type: "STAGING" },
            ],
          },
        }),
      ),
    );
    await openMove();
    await scanAll([LPN_1]);
    await userEvent.type(destination(LPN_1), "HCM");
    await waitFor(() =>
      expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
        "HCM-A01-1-B",
        "HCM-PACK01",
      ]),
    );
  });

  it("does not ask the BE for bin suggestions — moves only record from where to where", async () => {
    const asked = vi.fn();
    server.use(
      http.get(moveEndpoint(MOVE_API.binSuggestions), () => {
        asked();
        return HttpResponse.json({ success: true, data: { suggestions: [] } });
      }),
    );
    await openMove();
    await scanAll([LPN_1]);
    await userEvent.type(destination(LPN_1), "H");
    expect(asked).not.toHaveBeenCalled();
  });
});

describe("move form — LPN combobox (Excel-like rows)", () => {
  it("lists in-stock cartons of the tab warehouse; picking one turns the empty row into that carton", async () => {
    const asked: (string | null)[] = [];
    server.use(
      cartonOptions([{ lpn: LPN_2, sku: "SOFA-3S-GREY", locationCode: "HCM-A01-1-B" }], asked),
    );
    await openMove();
    const input = lpnInputs()[0];
    if (!input) throw new Error("no empty LPN row");
    await userEvent.type(input, "0002");
    // Gõ → đợi ngừng gõ rồi tìm theo một phần LPN (q)
    await waitFor(() => expect(asked).toContain("0002"));
    await userEvent.click(await screen.findByRole("option", { name: new RegExp(LPN_2) }));
    expect(await screen.findByText(LPN_2)).toBeInTheDocument();
    expect(destination(LPN_2)).toBeInTheDocument();
  });

  it("the table always keeps one row; + adds empty rows and the last row cannot be removed", async () => {
    await openMove();
    expect(screen.queryByRole("button", { name: MOVE_LABELS.cancelRow })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: MOVE_LABELS.addRow }));
    expect(lpnInputs()).toHaveLength(2);
    const [first] = screen.getAllByRole("button", { name: MOVE_LABELS.cancelRow });
    if (!first) throw new Error("no remove button");
    await userEvent.click(first);
    expect(lpnInputs()).toHaveLength(1);
    expect(screen.queryByRole("button", { name: MOVE_LABELS.cancelRow })).toBeNull();
  });
});

describe("move form — destination map (docs 11 §4.1 bước 1–2)", () => {
  /** Bản đồ giả: tầng route ghép bản đồ kho thật; ở đây chỉ cần xem dữ liệu đưa vào và bấm chọn. */
  function stubMap() {
    const seen: DestinationMapProps[] = [];
    const map: DestinationMap = (props) => {
      seen.push(props);
      return (
        <button type="button" disabled={props.disabled} onClick={() => props.onPick("HCM-PACK01")}>
          pick-pack
        </button>
      );
    };
    return { map, last: () => seen.at(-1) };
  }

  it("works for the row being chosen: marks where its carton is, a pick fills it, then the next empty row", async () => {
    const stub = stubMap();
    await openMove(stub.map);
    expect(screen.getByText(MOVE_LABELS.mapIdle)).toBeInTheDocument();
    expect(stub.last()?.disabled).toBe(true);
    await scanAll([LPN_1, LPN_2]);
    expect(screen.getByText(MOVE_LABELS.mapTarget(LPN_1))).toBeInTheDocument();
    await waitFor(() => expect(stub.last()?.marked).toEqual(["HCM-A01-1-A"]));
    expect(stub.last()?.suggested).toEqual([]);
    expect(stub.last()?.pickable.has("HCM-A01-1-A")).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "pick-pack" }));
    expect(destination(LPN_1)).toHaveValue("HCM-PACK01");
    expect(screen.getByText(MOVE_LABELS.mapTarget(LPN_2))).toBeInTheDocument();
    await waitFor(() => expect(stub.last()?.marked).toEqual(["HCM-A01-1-B"]));

    // Tick radio của một dòng → bản đồ chọn cho dòng đó
    await userEvent.click(screen.getByRole("radio", { name: MOVE_LABELS.mapRowFor(LPN_1) }));
    expect(screen.getByText(MOVE_LABELS.mapTarget(LPN_1))).toBeInTheDocument();
  });
});
