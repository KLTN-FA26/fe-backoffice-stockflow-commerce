import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FILE_PREVIEW_LABELS as L } from "@/constants/labels-file-preview";

import { SignedFilePreview } from "./SignedFilePreview";

describe("SignedFilePreview", () => {
  it("plays a signed video and refreshes an expired link", async () => {
    const onRefresh = vi.fn();
    render(
      <SignedFilePreview
        url="https://files.example/sample.mp4"
        contentType="video/mp4"
        alt="Mẫu in"
        onRefresh={onRefresh}
      />,
    );
    const video = screen.getByLabelText("Mẫu in");
    expect(video).toHaveAttribute("controls");
    expect(video).toHaveAttribute("preload", "metadata");
    act(() => {
      video.dispatchEvent(new Event("error"));
    });
    expect(screen.getByText(L.failed)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: L.refresh }));
    expect(onRefresh).toHaveBeenCalledOnce();
  });
  it("opens gallery from a thumbnail with mouse and keyboard", async () => {
    const onOpen = vi.fn();
    render(
      <SignedFilePreview
        url="https://files.example/sample.jpg"
        contentType="image/jpeg"
        alt="Mẫu in"
        size="thumb"
        onRefresh={vi.fn()}
        onOpen={onOpen}
      />,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Mẫu in" }));
    await user.keyboard("{Enter}");
    expect(onOpen).toHaveBeenCalledTimes(2);
  });
});
