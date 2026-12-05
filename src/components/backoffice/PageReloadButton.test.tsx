import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SHELL_TOGGLE_LABELS } from "@/constants/labels-nav";
import { TooltipProvider } from "@/components/ui/tooltip";

import { PageReloadButton } from "./PageReloadButton";

function Probe({ fetcher }: { fetcher: () => Promise<number> }) {
  useQuery({ queryKey: ["probe"], queryFn: fetcher, staleTime: Infinity });
  return null;
}

describe("PageReloadButton", () => {
  it("bấm thì gọi lại query đang hiện trên trang", async () => {
    const fetcher = vi.fn().mockResolvedValue(1);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TooltipProvider>
          <Probe fetcher={fetcher} />
          <PageReloadButton />
        </TooltipProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));

    await userEvent.click(screen.getByRole("button", { name: SHELL_TOGGLE_LABELS.reload }));

    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: SHELL_TOGGLE_LABELS.reload })).toBeEnabled();
  });
});
