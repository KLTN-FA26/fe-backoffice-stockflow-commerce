import { describe, expect, it } from "vitest";

import { PLATE_SET_REFUSAL_MESSAGES } from "@/constants/labels-plate-set";
import { ApiError } from "@/lib/api/error";

import { plateSetErrorMessage, remakeErrorMessage } from "../errors";

const refused = (details: Record<string, unknown>) =>
  new ApiError(
    409,
    "PLATE_SET_STATE_INVALID",
    "x",
    undefined,
    undefined,
    undefined,
    undefined,
    details,
  );

describe("remakeErrorMessage", () => {
  it("names a set made again already (details carry the cause)", () => {
    expect(remakeErrorMessage(refused({ status: "RETIRED", cause: "REMAKE_WORN" }))).toBe(
      PLATE_SET_REFUSAL_MESSAGES.REMAKE_NOT_READY,
    );
  });

  it("names a set with no SKU still sold (details without cause)", () => {
    expect(remakeErrorMessage(refused({ status: "RETIRED" }))).toBe(
      PLATE_SET_REFUSAL_MESSAGES.NO_SKU_SOLD,
    );
  });

  it("falls back to the shared message for other errors", () => {
    const other = new ApiError(409, "OPTIMISTIC_LOCK", "x");
    expect(remakeErrorMessage(other)).toBe(plateSetErrorMessage(other));
  });
});
