import { ApiError } from "@/lib/api/error";

/** The BE refuses a search that matches more than 1,000 customers (BE-16): the reader has to type something narrower. */
export function isSearchTooBroad(error: unknown): boolean {
  return (
    error instanceof ApiError && error.code === "VALIDATION_FAILED" && !!error.fieldErrors?.search
  );
}
