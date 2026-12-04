import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProjectConversationAction } from "./ProjectConversationAction";
import { mockApi, renderScreen } from "@/test/api-screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
afterEach(() => {
  vi.restoreAllMocks();
  push.mockClear();
});
describe("open project conversation", () => {
  it("opens the project's find-or-create endpoint and navigates to its conversation", async () => {
    const api = mockApi("SALES_STAFF", {
      post: { "/chat/conversations": () => ({ id: "conversation", reused: true }) },
    });
    renderScreen(
      <ProjectConversationAction customerId="customer" projectId="project" />,
      "SALES_STAFF",
    );
    await userEvent.click(await screen.findByRole("button", { name: "Mở chat dự án" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/chat/conversation"));
    expect(api.post).toHaveBeenCalledWith("/chat/conversations", {
      customerId: "customer",
      contextKind: "DESIGN_PROJECT",
      contextId: "project",
    });
  });
  it("hides the action without chat create permission", () => {
    mockApi("PRODUCTION_COORDINATOR");
    renderScreen(
      <ProjectConversationAction customerId="customer" projectId="project" />,
      "PRODUCTION_COORDINATOR",
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});
