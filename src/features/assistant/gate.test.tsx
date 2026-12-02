/** Cổng trợ lý: cờ tắt → không render, không lệnh mạng; bật cờ → theo mã quyền (≥ 3 bộ quyền). */
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASSISTANT_PERMISSIONS } from "@/constants/assistant";

import { workQueueFixture } from "./__fixtures__/contract";
import { assistantCalls, mockAssistantApi, renderAssistant } from "./__fixtures__/render";
import { useAssistantGate } from "./gate";
import { useWorkQueue } from "./queries";

import type { PermissionCode } from "@/lib/auth/me-permissions";

const P = ASSISTANT_PERMISSIONS;

function Probe({ perms }: { perms: readonly PermissionCode[] }) {
  const enabled = useAssistantGate(...perms);
  const query = useWorkQueue(null, enabled);
  return <p>{enabled ? `on:${query.data?.sections.length ?? "…"}` : "off"}</p>;
}

afterEach(() => vi.restoreAllMocks());

describe("useAssistantGate", () => {
  it("cờ tắt → off, không lệnh nào tới /assistant dù đủ quyền", async () => {
    const { get } = mockAssistantApi([P.conversationsRead], {
      get: { "/assistant/work-queue": () => workQueueFixture },
    });
    renderAssistant(<Probe perms={[P.conversationsRead]} />, { flag: false });
    expect(await screen.findByText("off")).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(assistantCalls(get)).toBe(0);
  });

  it.each([
    ["Sale có assistant-conversations:READ", [P.conversationsRead], [P.conversationsRead], "on:4"],
    ["Kho không có quyền trợ lý", ["inventory-stock-packages:READ"], [P.conversationsRead], "off"],
    ["Thiếu quyền thứ hai", [P.conversationsRead], [P.conversationsRead, P.usageRead], "off"],
    [
      "Quản trị đủ cả hai",
      [P.conversationsRead, P.usageRead],
      [P.conversationsRead, P.usageRead],
      "on:4",
    ],
  ] as const)("%s", async (_name, held, needed, expected) => {
    const { get } = mockAssistantApi(held, {
      get: { "/assistant/work-queue": () => workQueueFixture },
    });
    renderAssistant(<Probe perms={needed} />);
    await waitFor(() => expect(screen.getByText(expected)).toBeInTheDocument());
    if (expected === "off") expect(assistantCalls(get)).toBe(0);
  });
});
