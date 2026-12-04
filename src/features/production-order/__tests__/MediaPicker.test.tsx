import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS, PRODUCTION_LIMITS } from "@/constants";
import { SAMPLE_MEDIA_ACCEPT, SAMPLE_MEDIA_TYPES } from "@/constants/production";

import { MediaPicker } from "../components/sample/MediaPicker";

const S = PRODUCTION_LABELS.sample;
function Picker() {
  const [files, setFiles] = useState<File[]>([]);
  return <MediaPicker files={files} onChange={setFiles} />;
}
beforeEach(() => {
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: vi.fn((file: File) => `blob:${file.name}`),
      revokeObjectURL: vi.fn(),
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("MediaPicker", () => {
  it.each(["image/gif", "image/svg+xml", "image/heic", "application/pdf", ""])(
    "refuses %s at pick time",
    async (type) => {
      render(<Picker />);
      await userEvent
        .setup({ applyAccept: false })
        .upload(screen.getByLabelText(new RegExp(S.files)), new File(["x"], "bad", { type }));
      expect(screen.getByRole("alert")).toHaveTextContent(S.badType("bad"));
      expect(screen.queryByRole("button", { name: S.removeFile("bad") })).toBeNull();
      expect(URL.createObjectURL).not.toHaveBeenCalled();
    },
  );
  it("accepts all six backend types and revokes previews on remove/unmount", async () => {
    const user = userEvent.setup();
    const view = render(<Picker />);
    const input = screen.getByLabelText(new RegExp(S.files));
    expect(input).toHaveAttribute("accept", SAMPLE_MEDIA_ACCEPT);
    expect(input).toHaveAttribute("multiple");
    await user.upload(
      input,
      SAMPLE_MEDIA_TYPES.map((type, i) => new File(["x"], `${i}`, { type })),
    );
    expect(URL.createObjectURL).toHaveBeenCalledTimes(6);
    expect(screen.getAllByRole("img")).toHaveLength(3);
    expect(screen.getByLabelText("3")).toHaveAttribute("src", "blob:3");
    await user.click(screen.getByRole("button", { name: S.removeFile("5") }));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:5");
    view.unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(6);
  });
  it("caps a batch at ten and refuses oversize files", async () => {
    render(<Picker />);
    const large = new File(["x"], "large.png", { type: "image/png" });
    Object.defineProperty(large, "size", { value: PRODUCTION_LIMITS.mediaMaxBytes + 1 });
    const files = Array.from(
      { length: 11 },
      (_, i) => new File(["x"], `${i}.png`, { type: "image/png" }),
    );
    await userEvent.upload(screen.getByLabelText(new RegExp(S.files)), [large, ...files]);
    expect(screen.getByText(S.tooLarge(large.name))).toBeVisible();
    expect(screen.getByText(S.tooMany)).toBeVisible();
    expect(screen.getAllByRole("img")).toHaveLength(10);
  });
});
