import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatDesiredDelivery } from "@/lib/format/delivery-window";
import { mockApi, renderScreen } from "@/test/api-screen";

import {
  CUSTOMER_ID,
  legacyDesignQuoteRequestCard,
  overview,
  quoteRequestCard,
} from "../__fixtures__/chat";
import { QuoteRequestCardBody } from "../components/QuoteRequestCardBody";
import { chatCardSchema, chatMessageSchema } from "../schemas";
import { quoteRequestView } from "../selectors";

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => vi.restoreAllMocks());

const DATES = ["2026-12-09", "2026-12-23"];

function renderCard(raw: unknown, dates?: string[]) {
  const message = chatMessageSchema.parse(raw);
  const card = chatCardSchema.parse({
    ...message.card,
    payload: { ...message.card?.payload, ...(dates ? { desiredDeliveryDates: dates } : {}) },
  });
  mockApi("SALES_STAFF", { get: { [`/chat/customers/${CUSTOMER_ID}/overview`]: () => overview } });
  renderScreen(
    <QuoteRequestCardBody
      message={message}
      card={card}
      quoteGate={{ allowed: true, hint: null }}
    />,
    "SALES_STAFF",
  );
  return card;
}

describe("kế hoạch 2 §C — khách gợi ý nhiều ngày giao", () => {
  it("định dạng: nhiều ngày → 'Khách muốn giao N đợt: …'; một ngày → ngày đó; không có → null", () => {
    expect(formatDesiredDelivery(DATES)).toBe("Khách muốn giao 2 đợt: 09/12/2026, 23/12/2026");
    expect(formatDesiredDelivery(["2026-12-09"])).toBe("09/12/2026");
    expect(formatDesiredDelivery([], "2026-12-09")).toBe("09/12/2026");
    expect(formatDesiredDelivery(undefined)).toBeNull();
  });

  it("thẻ chat đọc desiredDeliveryDates; vắng → []", () => {
    const card = renderCard(quoteRequestCard([]), DATES);
    expect(quoteRequestView(card).desiredDeliveryDates).toEqual(DATES);
    expect(
      quoteRequestView(chatCardSchema.parse(chatMessageSchema.parse(quoteRequestCard([])).card))
        .desiredDeliveryDates,
    ).toEqual([]);
  });

  it("thẻ yêu cầu theo dự án hiện các ngày khách muốn giao", async () => {
    renderCard(quoteRequestCard([]), DATES);
    expect(
      await screen.findByText("Khách muốn giao 2 đợt: 09/12/2026, 23/12/2026"),
    ).toBeInTheDocument();
  });

  it("thẻ từng bản cũ: nhiều ngày thay cho một ngày; không có danh sách thì vẫn một ngày", async () => {
    renderCard(legacyDesignQuoteRequestCard([]), DATES);
    expect(await screen.findByText(/Khách muốn giao 2 đợt/)).toBeInTheDocument();
    expect(screen.queryByText(/giao mong muốn/)).toBeNull();
  });
});
