import { act, renderHook, waitFor } from "@testing-library/react";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it } from "vitest";

import { useMapUrlState } from "./useMapUrlState";

describe("useMapUrlState — đổi chế độ 2D / 3D", () => {
  it("đang xem một kệ ở 3D, bấm sang 2D → bỏ kệ đang chọn (không tự mở dialog kệ)", async () => {
    const { result } = renderHook(() => useMapUrlState(), {
      wrapper: withNuqsTestingAdapter({
        searchParams: "?view=3d&selected=shelf-1",
        hasMemory: true,
      }),
    });
    expect(result.current.selectedId).toBe("shelf-1");

    act(() => result.current.setView("2d"));

    await waitFor(() => expect(result.current.view).toBe("2d"));
    expect(result.current.selectedId).toBeNull();
  });
});
