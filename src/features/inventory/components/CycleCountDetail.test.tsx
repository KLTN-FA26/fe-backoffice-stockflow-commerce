import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CYCLE_COUNT_API,
  CYCLE_COUNT_ERROR_MESSAGES,
  CYCLE_COUNT_LABELS as L,
} from "@/constants/cycle-count";
import { INVENTORY_LABELS, INVENTORY_ROUTES } from "@/constants/inventory";
import { CYCLE_COUNT_PERMISSIONS, INVENTORY_PERMISSIONS } from "@/constants/permissions";

import {
  cycleCountFixture,
  cycleCountLineFixture,
  inventoryEndpoint,
  inventoryPermissions,
  renderInventory,
  setInventoryTestActor,
} from "../test-support";
import { CycleCountDetail } from "./CycleCountDetail";

import type { CycleCount } from "../cycle-count-types";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));

const server = setupServer();
const P = CYCLE_COUNT_PERMISSIONS;
// Seeded grants (BE V20260903000100, V20261023000300, V20261028001000): the counter reads and counts, the manager
// also plans and decides.
const COUNTER = [P.viewPage, P.read, P.update];
const MANAGER = [P.viewPage, P.read, P.create, P.update, P.approve];
const BIN = "HCM-A01-1-B";
const LPN = "LPN-20261110-000001";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= () => undefined;
  Element.prototype.scrollIntoView ??= () => undefined;
});
beforeEach(() => {
  localStorage.clear();
  navigation.push.mockClear();
  setInventoryTestActor("Warehouse Staff");
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const detail = (count: CycleCount) => inventoryEndpoint(CYCLE_COUNT_API.detail(count.id));
const ok = (data: unknown, status = 200) => HttpResponse.json({ success: true, data }, { status });
const fail = (errorCode: string, status: number) =>
  HttpResponse.json({ success: false, errorCode, message: "English backend prose" }, { status });

/** Serve a mutable sheet; every write handler may return the next state. */
function serveSheet(initial: CycleCount, permissions: string[]) {
  let sheet = initial;
  server.use(
    inventoryPermissions(permissions as never),
    http.get(detail(initial), () => ok(sheet)),
  );
  return {
    get current() {
      return sheet;
    },
    set(next: CycleCount) {
      sheet = next;
    },
  };
}

describe("blind count by a counter (docs 20 §4.2 b, BR-07)", () => {
  const sheet = () =>
    cycleCountFixture({
      status: "PLANNED",
      blind: true,
      lines: [cycleCountLineFixture({ lpn: LPN, locationCode: BIN })],
    });

  it("phiếu của kho khác mở trong tab → không hiện dưới kho sai, chuyển đi (spec §2)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const count = { ...sheet(), warehouseId: "d0000001-0000-4000-8000-0000000000ff" };
    serveSheet(count, COUNTER);
    renderInventory(<CycleCountDetail id={count.id} />);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/admin/warehouse-map"));
    expect(screen.queryByRole("heading", { name: count.countNumber })).toBeNull();
  });

  it("lists the cartons to find without the books, the note or any variance", async () => {
    const count = sheet();
    serveSheet(count, COUNTER);
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByRole("heading", { name: count.countNumber })).toBeInTheDocument();
    const row = screen.getByText(LPN).closest("tr");
    if (!row) throw new Error("line not rendered");
    expect(within(row).getByText(BIN)).toBeInTheDocument();
    expect(within(row).getByText(L.lineState.pending)).toBeInTheDocument();
    // No books column, no variance column, no note, no quantity field anywhere.
    expect(screen.queryByRole("columnheader", { name: L.booked })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: L.variance })).not.toBeInTheDocument();
    expect(screen.queryByText(L.bookedYes)).not.toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    // Cancel and recount belong to whoever decides counts.
    expect(screen.queryByRole("button", { name: L.cancel })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.recount })).not.toBeInTheDocument();
  });

  it("ticking a carton counts it present with `found: true` and the line's own LPN", async () => {
    const count = sheet();
    const server$ = serveSheet(count, COUNTER);
    const lineId = count.lines[0]?.id ?? "";
    const bodies = vi.fn();
    server.use(
      http.put(inventoryEndpoint(CYCLE_COUNT_API.line(count.id, lineId)), async ({ request }) => {
        bodies(await request.json());
        const next = {
          ...count,
          status: "IN_PROGRESS",
          lines: [{ ...cycleCountLineFixture({ ...count.lines[0], found: true }) }],
        };
        server$.set(next);
        return ok(next);
      }),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    await userEvent.click(await screen.findByRole("checkbox", { name: L.checkFor(LPN) }));
    await waitFor(() => expect(bodies).toHaveBeenCalledWith({ found: true, lpn: LPN }));
    const row = screen.getByText(LPN).closest("tr");
    if (!row) throw new Error("line not rendered");
    expect(await within(row).findByText(L.lineState.present)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: L.checkFor(LPN) })).toBeChecked();
    // Every carton is counted now: the sheet can be submitted.
    expect(screen.getByRole("button", { name: L.submit })).toBeEnabled();
  });

  it("unticking a counted carton reports it not found with `found: false`", async () => {
    const count = cycleCountFixture({
      status: "IN_PROGRESS",
      blind: true,
      lines: [cycleCountLineFixture({ lpn: LPN, locationCode: BIN, found: true })],
    });
    const server$ = serveSheet(count, COUNTER);
    const lineId = count.lines[0]?.id ?? "";
    const bodies = vi.fn();
    server.use(
      http.put(inventoryEndpoint(CYCLE_COUNT_API.line(count.id, lineId)), async ({ request }) => {
        bodies(await request.json());
        const next = {
          ...count,
          lines: [cycleCountLineFixture({ ...count.lines[0], found: false })],
        };
        server$.set(next);
        return ok(next);
      }),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    await userEvent.click(await screen.findByRole("checkbox", { name: L.checkFor(LPN) }));
    // BE has no "uncounted" again (`found` is required): unticking means the carton is not on the shelf
    await waitFor(() => expect(bodies).toHaveBeenCalledWith({ found: false }));
    const row = screen.getByText(LPN).closest("tr");
    if (!row) throw new Error("line not rendered");
    expect(await within(row).findByText(L.lineState.missing)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: L.checkFor(LPN) })).not.toBeChecked();
  });

  it("filters the lines by a column without calling the backend again", async () => {
    const count = cycleCountFixture({
      blind: true,
      lines: [
        cycleCountLineFixture({ lpn: LPN, locationCode: BIN }),
        cycleCountLineFixture({ lpn: "LPN-OTHER", locationCode: "HCM-B02-1-A" }),
      ],
    });
    let reads = 0;
    server.use(
      inventoryPermissions(COUNTER as never),
      http.get(detail(count), () => {
        reads += 1;
        return ok(count);
      }),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    await screen.findByText("LPN-OTHER");
    const before = reads;
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`Lọc ${L.location}`) }));
    await userEvent.type(screen.getByPlaceholderText(L.columnSearch(L.location)), "b02");
    await waitFor(() => expect(screen.queryByText(LPN)).not.toBeInTheDocument());
    expect(screen.getByText("LPN-OTHER")).toBeInTheDocument();
    expect(reads).toBe(before);
  });

  it("will not submit while a carton is still uncounted", async () => {
    const count = sheet();
    serveSheet(count, COUNTER);
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByRole("button", { name: L.submit })).toBeDisabled();
  });

  it("submits a fully counted sheet; it becomes Completed and nothing can be counted any more", async () => {
    const counted = cycleCountFixture({
      status: "IN_PROGRESS",
      lines: [cycleCountLineFixture({ lpn: LPN, locationCode: BIN, found: false })],
    });
    const server$ = serveSheet(counted, COUNTER);
    const submitted = vi.fn();
    server.use(
      http.post(inventoryEndpoint(CYCLE_COUNT_API.submission(counted.id)), () => {
        submitted();
        const next = { ...counted, status: "COMPLETED", completedAt: "2026-11-12T03:00:00Z" };
        server$.set(next);
        return ok(next);
      }),
    );
    renderInventory(<CycleCountDetail id={counted.id} />);
    await userEvent.click(await screen.findByRole("button", { name: L.submit }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: L.submit }),
    );
    // The header status dot (the stepper also names every step, so match the dot by its status)
    expect(await screen.findByText("Đã nộp", { selector: "[data-status]" })).toBeInTheDocument();
    expect(submitted).toHaveBeenCalledTimes(1);
    // Completed: no tick boxes, no submit; a counter has no recount either.
    expect(screen.queryByRole("checkbox", { name: L.checkFor(LPN) })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.submit })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.recount })).not.toBeInTheDocument();
  });

  it("explains in Vietnamese when the submit is refused, never the backend text", async () => {
    const counted = cycleCountFixture({
      lines: [cycleCountLineFixture({ lpn: LPN, locationCode: BIN, found: true })],
    });
    serveSheet(counted, COUNTER);
    server.use(
      http.post(inventoryEndpoint(CYCLE_COUNT_API.submission(counted.id)), () =>
        fail("CYCLE_COUNT_STALE", 409),
      ),
    );
    renderInventory(<CycleCountDetail id={counted.id} />);
    await userEvent.click(await screen.findByRole("button", { name: L.submit }));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: L.submit }),
    );
    expect(await screen.findByText(CYCLE_COUNT_ERROR_MESSAGES.stale)).toBeInTheDocument();
    expect(screen.queryByText(/English backend prose/)).not.toBeInTheDocument();
  });

  it("assigned to someone else: the backend refuses and the counter is told so", async () => {
    const count = sheet();
    serveSheet(count, COUNTER);
    const lineId = count.lines[0]?.id ?? "";
    server.use(
      http.put(inventoryEndpoint(CYCLE_COUNT_API.line(count.id, lineId)), () =>
        fail("CYCLE_COUNT_NOT_ASSIGNEE", 403),
      ),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    await userEvent.click(await screen.findByRole("checkbox", { name: L.checkFor(LPN) }));
    expect(await screen.findByText(CYCLE_COUNT_ERROR_MESSAGES.notAssignee)).toBeInTheDocument();
  });
});

describe("the manager's view (docs 20 §4.2 d–e, BR-07)", () => {
  const ADJ = "d0000001-0000-4000-8000-0000000000e1";
  const rejectedLine = cycleCountLineFixture({
    lpn: LPN,
    locationCode: BIN,
    booked: true,
    found: false,
    adjustments: [
      { id: ADJ, number: "ADJ-20261112-0001", direction: "WRITE_OFF", status: "REJECTED" },
    ],
  });
  const postedLine = cycleCountLineFixture({
    lpn: "LPN-OK",
    locationCode: BIN,
    booked: true,
    found: true,
  });

  beforeEach(() => setInventoryTestActor("Warehouse Manager"));

  it("sees the books, the variance and a link to each COUNT_VARIANCE adjustment", async () => {
    const count = cycleCountFixture({
      status: "COMPLETED",
      note: "Báo thiếu thùng khi lấy hàng",
      lines: [rejectedLine, postedLine],
    });
    serveSheet(count, [...MANAGER, INVENTORY_PERMISSIONS.adjustmentRead]);
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByText("Báo thiếu thùng khi lấy hàng")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: L.booked })).toBeInTheDocument();
    const shortRow = screen.getByText(LPN).closest("tr");
    if (!shortRow) throw new Error("line not rendered");
    expect(within(shortRow).getByText(L.bookedYes)).toBeInTheDocument();
    expect(within(shortRow).getByText(L.shortage)).toBeInTheDocument();
    expect(within(shortRow).getByRole("link", { name: "ADJ-20261112-0001" })).toHaveAttribute(
      "href",
      INVENTORY_ROUTES.adjustment(ADJ),
    );
    const okRow = screen.getByText("LPN-OK").closest("tr");
    if (!okRow) throw new Error("line not rendered");
    expect(within(okRow).getByText(L.noVariance)).toBeInTheDocument();
    // The way to the approver's queue.
    expect(screen.getByRole("link", { name: L.pendingAdjustments })).toHaveAttribute(
      "href",
      `${INVENTORY_ROUTES.adjustments}?status=PENDING_APPROVAL`,
    );
  });

  it("recounts only lines whose variance was rejected: a new blind sheet, the old one untouched", async () => {
    const count = cycleCountFixture({
      status: "COMPLETED",
      lines: [rejectedLine, postedLine],
    });
    serveSheet(count, MANAGER);
    const next = cycleCountFixture({ countNumber: "CC-RECOUNT", lines: [] });
    const bodies = vi.fn();
    server.use(
      http.post(inventoryEndpoint(CYCLE_COUNT_API.recounts(count.id)), async ({ request }) => {
        bodies(await request.json());
        return ok(next, 201);
      }),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    const pick = await screen.findByRole("checkbox", { name: L.recountPick(LPN) });
    // The posted line is not offered.
    expect(
      screen.queryByRole("checkbox", { name: L.recountPick("LPN-OK") }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: L.recount })).toBeDisabled();
    await userEvent.click(pick);
    await userEvent.click(screen.getByRole("button", { name: L.recount }));
    const dialog = screen.getByRole("dialog");
    await userEvent.type(within(dialog).getByLabelText(L.recountNote), "Nghi đếm sai");
    await userEvent.click(within(dialog).getByRole("button", { name: L.recount }));
    await waitFor(() =>
      expect(bodies).toHaveBeenCalledWith({ lineIds: [rejectedLine.id], note: "Nghi đếm sai" }),
    );
    await waitFor(() =>
      expect(navigation.push).toHaveBeenCalledWith(
        `/admin/warehouse-map/HCM/cycle-counts/${next.id}`,
      ),
    );
  });

  it("cancels an open sheet only with a reason", async () => {
    const count = cycleCountFixture({
      status: "IN_PROGRESS",
      lines: [cycleCountLineFixture({ lpn: LPN, locationCode: BIN, booked: true })],
    });
    const server$ = serveSheet(count, MANAGER);
    const bodies = vi.fn();
    server.use(
      http.post(inventoryEndpoint(CYCLE_COUNT_API.cancellation(count.id)), async ({ request }) => {
        bodies(await request.json());
        const cancelled = { ...count, status: "CANCELLED" };
        server$.set(cancelled);
        return ok(cancelled);
      }),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    await userEvent.click(await screen.findByRole("button", { name: L.cancel }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: L.cancel })).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText(/Lý do huỷ/), "Kho kiểm lại sau");
    await userEvent.click(within(dialog).getByRole("button", { name: L.cancel }));
    await waitFor(() => expect(bodies).toHaveBeenCalledWith({ reason: "Kho kiểm lại sau" }));
    // The header status dot (the stepper also names every step, so match the dot by its status)
    expect(await screen.findByText("Đã huỷ", { selector: "[data-status]" })).toBeInTheDocument();
    // Cancelled is terminal: no tick box, no action.
    expect(
      screen.queryByRole("checkbox", { name: new RegExp(L.checkFor("")) }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.cancel })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.recount })).not.toBeInTheDocument();
  });

  it("a Completed sheet offers recount, not submit, counting or cancel", async () => {
    const count = cycleCountFixture({ status: "COMPLETED", lines: [rejectedLine] });
    serveSheet(count, MANAGER);
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByRole("button", { name: L.recount })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.submit })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.cancel })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: new RegExp(L.checkFor("")) }),
    ).not.toBeInTheDocument();
  });
});

describe("permissions (codes, never role names)", () => {
  it("a reader without UPDATE sees the sheet but cannot count or submit", async () => {
    const count = cycleCountFixture({
      lines: [cycleCountLineFixture({ lpn: LPN, locationCode: BIN })],
    });
    serveSheet(count, [P.viewPage, P.read]);
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByRole("heading", { name: count.countNumber })).toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: new RegExp(L.checkFor("")) }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: L.submit })).not.toBeInTheDocument();
  });

  it.each([
    ["VIEW_PAGE alone", [P.viewPage]],
    ["READ alone", [P.read]],
  ] as const)("is denied with %s and never asks for the sheet", async (_, permissions) => {
    const count = cycleCountFixture();
    const fetched = vi.fn();
    server.use(
      inventoryPermissions([...permissions]),
      http.get(detail(count), () => {
        fetched();
        return ok(count);
      }),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByText(INVENTORY_LABELS.denied)).toBeInTheDocument();
    expect(fetched).not.toHaveBeenCalled();
  });

  it("a sheet of another warehouse is a Vietnamese not-found, not the backend text", async () => {
    const count = cycleCountFixture();
    server.use(
      inventoryPermissions(COUNTER as never),
      http.get(detail(count), () => fail("NOT_FOUND", 404)),
    );
    renderInventory(<CycleCountDetail id={count.id} />);
    expect(await screen.findByText(/không tồn tại hoặc không thuộc phạm vi/i)).toBeInTheDocument();
    expect(screen.queryByText(/English backend prose/)).not.toBeInTheDocument();
  });
});
