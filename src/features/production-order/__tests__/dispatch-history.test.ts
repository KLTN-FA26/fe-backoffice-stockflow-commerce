import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_LABELS } from "@/constants";

import { api } from "@/lib/api/client";

import { bePage } from "../__fixtures__/production-order";
import { getDispatch } from "../api";
import { mailFailureNotices } from "../mail-selectors";

const L = PRODUCTION_LABELS.dispatch;

afterEach(() => vi.restoreAllMocks());
describe("dispatch view: latest[] replaces reading every page", () => {
  it("one request; a failed type pushed off page 0 still shows from latest[]", async () => {
    const sent = {
      message: "production_order_sent",
      mailType: "SENT",
      status: "SENT",
      generation: 7,
      attemptNumber: 5,
    };
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        channel: "EMAIL",
        messages: { ...bePage([sent]), hasNext: true },
        latest: [
          sent,
          {
            message: "production_order_sample_approved",
            mailType: "SAMPLE_APPROVED",
            status: "FAILED",
            generation: 0,
            attemptNumber: 5,
            gaveUp: true,
          },
        ],
      },
    });
    const data = await getDispatch("id", 0);
    expect(get).toHaveBeenCalledTimes(1);
    expect(mailFailureNotices(data, "IN_PRODUCTION")).toEqual([
      { text: L.sampleApprovalMailFailed, tone: "warning", canResend: true },
    ]);
  });
  it("classifies by mailType, not by the template code", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        channel: "EMAIL",
        messages: bePage([]),
        latest: [
          {
            message: "renamed_template_v2",
            mailType: "STOPPED",
            status: "FAILED",
            generation: 0,
            attemptNumber: 1,
            gaveUp: false,
          },
        ],
      },
    });
    const data = await getDispatch("id", 0);
    expect(mailFailureNotices(data, "CANCELLED")).toEqual([
      { text: L.stoppedMailRetrying, tone: "info", canResend: false },
    ]);
  });
  it("tolerates an unknown mailType (no banner) and parses with zod", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: {
        channel: "EMAIL",
        messages: bePage([]),
        latest: [
          { message: "x", mailType: "FUTURE", status: "FAILED", generation: 0, attemptNumber: 5 },
        ],
      },
    });
    expect(mailFailureNotices(await getDispatch("id", 0), "SENT")).toEqual([]);
    vi.spyOn(api, "get").mockResolvedValue({
      data: { channel: "EMAIL", messages: bePage([{ message: "x", status: "FAILED" }]) },
    });
    await expect(getDispatch("id", 0)).rejects.toThrow();
  });
});
