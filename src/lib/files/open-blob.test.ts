import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openBlob, openFile } from "./open-blob";

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:pdf");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe("openBlob", () => {
  it("opens the file in a new tab and does not download", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(window);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    openBlob(new Blob(["%PDF"]), "a.pdf");
    expect(open).toHaveBeenCalledWith("blob:pdf", "_blank", "noopener,noreferrer");
    expect(click).not.toHaveBeenCalled();
  });

  it("falls back to a download when the popup is blocked", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    openBlob(new Blob(["%PDF"]), "a.pdf");
    expect(names).toEqual(["a.pdf"]);
  });

  it("openFile opens a downloaded file by its blob", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(window);
    openFile({ blob: new Blob(["%PDF"]), fileName: "b.pdf" });
    expect(open).toHaveBeenCalledTimes(1);
  });
});
