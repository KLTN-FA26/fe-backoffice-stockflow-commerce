import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import { useSampleUpload } from "../components/sample/useSampleUpload";
import { uploadSampleMedia } from "../sample-api";

vi.mock("../sample-api", () => ({ uploadSampleMedia: vi.fn() }));
afterEach(() => vi.resetAllMocks());
const file = (name: string) => new File(["x"], name, { type: "image/png" });

describe("sample upload batch", () => {
  it("continues after failure, retries only that file and reuses successful upload ids", async () => {
    const files = [file("a"), file("b"), file("c")];
    vi.mocked(uploadSampleMedia)
      .mockResolvedValueOnce("a")
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce("c");
    const { result } = renderHook(() => useSampleUpload("order"));
    await act(async () => {
      await expect(result.current.uploadAll(files)).rejects.toThrow();
    });
    expect(uploadSampleMedia).toHaveBeenCalledTimes(3);
    expect(result.current.states.get(files[1])?.state).toBe("error");
    expect(result.current.states.get(files[2])?.state).toBe("success");
    vi.mocked(uploadSampleMedia).mockResolvedValueOnce("b");
    await act(async () => {
      await result.current.retryFile(files[1]);
    });
    await act(async () => {
      expect(await result.current.uploadAll(files)).toEqual(["a", "b", "c"]);
    });
    expect(uploadSampleMedia).toHaveBeenCalledTimes(4);
  });
  it("removing a failed file permits submitting the successful subset", async () => {
    const a = file("a"),
      b = file("b");
    vi.mocked(uploadSampleMedia).mockRejectedValueOnce(new Error()).mockResolvedValueOnce("b");
    const { result } = renderHook(() => useSampleUpload("order"));
    await act(async () => {
      await expect(result.current.uploadAll([a, b])).rejects.toThrow();
    });
    await act(async () => {
      expect(await result.current.uploadAll([b])).toEqual(["b"]);
    });
    expect(uploadSampleMedia).toHaveBeenCalledTimes(2);
  });
  it("keeps ids after network errors but resets after a definitive 4xx", async () => {
    vi.mocked(uploadSampleMedia).mockResolvedValue("id");
    const files = [file("a")];
    const { result } = renderHook(() => useSampleUpload("order"));
    await act(async () => {
      await result.current.uploadAll(files);
      result.current.settleFailure(new ApiError(0, "NETWORK", "x"));
    });
    await act(async () => {
      await result.current.uploadAll(files);
    });
    expect(uploadSampleMedia).toHaveBeenCalledTimes(1);
    act(() => result.current.settleFailure(new ApiError(409, "CONFLICT", "x")));
    await act(async () => {
      await result.current.uploadAll(files);
    });
    expect(uploadSampleMedia).toHaveBeenCalledTimes(2);
  });
});
