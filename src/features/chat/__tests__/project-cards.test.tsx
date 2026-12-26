import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { DocumentCardBody } from "../components/DocumentCardBody";
import { ProjectDossier } from "../components/projects/ProjectDossier";
import { RequestOutcome } from "../components/projects/RequestOutcome";
import { chatCardSchema } from "../schemas";
import { mockApi, renderScreen } from "@/test/api-screen";

const project = { id: "p1", name: "Ly xanh", status: "ACTIVE" };

afterEach(() => vi.restoreAllMocks());

describe("project cards and dossier", () => {
  it("renders merge outcome, supplement base and contract amendment", async () => {
    mockApi("SALES_STAFF");
    renderScreen(
      <>
        <RequestOutcome
          value={{
            merge: { state: "DECLINED", declineReason: "Địa chỉ khác" },
            outcome: "CLOSED_BY_STAFF",
          }}
        />
        <DocumentCardBody
          card={chatCardSchema.parse({
            kind: "QUOTE",
            state: "OPEN",
            payload: { kind: "SUPPLEMENT", baseNumber: "QT-1" },
          })}
        />
        <DocumentCardBody
          card={chatCardSchema.parse({
            kind: "CONTRACT",
            state: "OPEN",
            payload: { amendedBy: "QT-1-BS1" },
          })}
        />
      </>,
      "SALES_STAFF",
    );
    expect(screen.getByText("Địa chỉ khác")).toBeInTheDocument();
    expect(screen.getByText(L.outcomes.CLOSED_BY_STAFF)).toBeInTheDocument();
    expect(screen.getByText(L.supplement("QT-1"))).toBeInTheDocument();
    expect(screen.getByText(L.amended("QT-1-BS1"))).toBeInTheDocument();
  });
  it("a request confirmed for pricing is not called quoted: its answer beside it says what it became", () => {
    mockApi("SALES_STAFF");
    const { container } = renderScreen(
      <RequestOutcome value={{ outcome: "QUOTED", pricingRequestNumber: "YCG-0007" }} />,
      "SALES_STAFF",
    );
    expect(container).not.toHaveTextContent(L.outcomes.QUOTED);
  });
  it("an outcome with nothing beside it to say so is spelled out", () => {
    mockApi("SALES_STAFF");
    renderScreen(<RequestOutcome value={{ outcome: "QUOTED" }} />, "SALES_STAFF");
    expect(screen.getByText(L.outcomes.QUOTED)).toBeInTheDocument();
  });
  it("a closed request says how it ended, once", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/chat/projects/p1/dossier": () => ({
          project,
          requests: [
            {
              id: "r1",
              status: "CLOSED",
              outcome: "CLOSED_BY_STAFF",
              lineCount: 1,
              approvedCount: 1,
            },
          ],
          quotes: [],
          orders: [],
        }),
      },
    });
    renderScreen(<ProjectDossier projectId="p1" />, "SALES_STAFF");
    expect(await screen.findByText(L.outcomes.CLOSED_BY_STAFF)).toBeInTheDocument();
    expect(screen.queryByText(L.requestStates.CLOSED)).not.toBeInTheDocument();
  });
  it("a quote card Sales took back reads 'Sale thu hồi để sửa · lý do' (BE DocumentCards revising payload)", () => {
    mockApi("SALES_STAFF");
    renderScreen(
      <DocumentCardBody
        card={chatCardSchema.parse({
          kind: "QUOTE",
          state: "OPEN",
          payload: {
            number: "QT-1",
            status: "DRAFT",
            revising: true,
            revisionCause: "SALES_WITHDRAWN",
            revisionNote: "Sai giá thùng",
          },
        })}
      />,
      "SALES_STAFF",
    );
    expect(
      screen.getByText(`Sale thu hồi để sửa · ${L.withdrawnNote("Sai giá thùng")}`),
    ).toBeInTheDocument();
  });
  it("a request without a delivery address shows its counts with no leading separator", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/chat/projects/p1/dossier": () => ({
          project,
          requests: [{ id: "r1", status: "OPEN", lineCount: 3, approvedCount: 1 }],
          quotes: [],
          orders: [],
        }),
      },
    });
    renderScreen(<ProjectDossier projectId="p1" />, "SALES_STAFF");
    expect(await screen.findByText("1/3")).toBeInTheDocument();
  });
  it("shows dossier quotes, order and contract", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/chat/projects/p1/dossier": () => ({
          project,
          requests: [],
          quotes: [
            {
              quote: {
                id: "q1",
                number: "QT-1",
                status: "SENT",
                kind: "STANDARD",
                revision: 1,
                revising: false,
              },
            },
          ],
          orders: [
            {
              id: "o1",
              number: "SO-1",
              status: "DRAFT",
              total: 100,
              currency: "VND",
              contract: { contract: { id: "c1", number: "HD-1", status: "SENT", revision: 1 } },
              amendments: [],
            },
          ],
        }),
      },
    });
    renderScreen(<ProjectDossier projectId="p1" />, "SALES_STAFF");
    expect(await screen.findByRole("link", { name: "QT-1" })).toHaveAttribute(
      "href",
      "/admin/quotes/q1",
    );
    expect(screen.getByRole("link", { name: "SO-1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^HD-1/ })).toBeInTheDocument();
  });
  it("pricing round 2 item 8: a request links the quote drawn from it; a withdrawn quote reads 'Sale thu hồi' + note", async () => {
    mockApi("SALES_STAFF", {
      get: {
        "/chat/projects/p1/dossier": () => ({
          project,
          requests: [
            {
              id: "r1",
              status: "QUOTED",
              outcome: "QUOTED",
              deliveryAddressLabel: "Kho Bình Dương",
              lineCount: 2,
              approvedCount: 2,
              quoteId: "q1",
              quoteNumber: "QT-1",
            },
          ],
          quotes: [
            {
              quote: {
                id: "q1",
                number: "QT-1",
                status: "DRAFT",
                kind: "STANDARD",
                revision: 2,
                revising: true,
                requestKey: "r1",
                revisionCause: "SALES_WITHDRAWN",
                revisionNote: "Sai giá thùng",
              },
            },
          ],
          orders: [],
        }),
      },
    });
    renderScreen(<ProjectDossier projectId="p1" />, "SALES_STAFF");
    expect(await screen.findByText(`${L.quotedAs}:`, { exact: false })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "QT-1" })[0]).toHaveAttribute(
      "href",
      "/admin/quotes/q1",
    );
    expect(
      screen.getByText(`${L.salesWithdrawn} · ${L.withdrawnNote("Sai giá thùng")}`),
    ).toBeInTheDocument();
  });
});
