import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CHAT_PROJECT_LABELS as L } from "@/constants/chat-projects";

import { conversation, CUSTOMER_ID, customerText } from "../__fixtures__/chat";
import { ProjectMessageContext } from "../components/projects/message-context";
import { MoveMessageAction } from "../components/projects/MoveMessageAction";
import { chatConversationSchema, chatMessageSchema } from "../schemas";
import { apiError, mockApi, renderScreen } from "@/test/api-screen";

afterEach(() => vi.restoreAllMocks());
describe("move message refusals", () => {
  it.each(["CHAT_NOT_ASSIGNEE", "CHAT_MESSAGE_NOT_FOUND", "CHAT_CONVERSATION_ENDED"] as const)(
    "shows %s in Vietnamese and keeps the picker",
    async (code) => {
      const conv = chatConversationSchema.parse({
        ...conversation,
        assignedAgentId: "u-test",
        project: null,
      });
      const message = chatMessageSchema.parse(customerText);
      mockApi("SALES_STAFF", {
        get: {
          [`/customers/${CUSTOMER_ID}/design-projects`]: () => [
            {
              id: "p",
              name: "Ly xanh",
              status: "ACTIVE",
              defaultProject: false,
              approvedDesigns: [],
            },
          ],
        },
        post: {
          [`/chat/conversations/${conv.id}/messages/${message.id}/move`]: () => {
            throw apiError(code === "CHAT_MESSAGE_NOT_FOUND" ? 404 : 409, code);
          },
        },
      });
      renderScreen(
        <ProjectMessageContext.Provider value={conv}>
          <MoveMessageAction message={message} />
        </ProjectMessageContext.Provider>,
        "SALES_STAFF",
      );
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: L.move }));
      await user.click(screen.getByRole("button", { name: "Mở danh sách Dự án" }));
      await user.click(await screen.findByRole("option", { name: /Ly xanh/ }));
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: L.move }));
      expect(await screen.findByRole("alert")).toHaveTextContent(L.errors[code]);
      expect(screen.getByRole("combobox", { name: L.project })).toHaveValue("Ly xanh");
    },
  );
});
