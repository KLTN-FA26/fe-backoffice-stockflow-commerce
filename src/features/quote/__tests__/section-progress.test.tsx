import { act, renderHook } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";

import { useQuoteSectionProgress } from "../components/form/useQuoteSectionProgress";

import type { QuoteFormValues } from "../types";

describe("Quote section progress", () => {
  it("counts a required project, validates its id and exempts legacy quotes", () => {
    const { result } = renderHook(() => {
      const form = useForm<QuoteFormValues>({
        defaultValues: {
          customerId: "customer",
          validUntil: "2026-12-31",
          deliveryAddressId: "",
          originWarehouseId: "",
          lines: [],
          projectId: "",
          projectOptional: false,
        },
      });
      return { form, progress: useQuoteSectionProgress(form, { estimateReady: false }) };
    });
    expect(result.current.progress.general).toBe(3);
    act(() => result.current.form.setValue("projectId", "invalid"));
    expect(result.current.progress.general).toBe(3);
    act(() => result.current.form.setValue("projectId", "11111111-1111-1111-1111-111111111111"));
    expect(result.current.progress.general).toBe(2);
    act(() => result.current.form.setValue("projectId", ""));
    expect(result.current.progress.general).toBe(3);
    act(() => result.current.form.setValue("projectOptional", true));
    expect(result.current.progress.general).toBe(2);
  });
});
