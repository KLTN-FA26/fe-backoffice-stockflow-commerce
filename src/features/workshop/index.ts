/**
 * Xưởng in của kho (ADR-0023) — public API barrel. Contract: BE `WorkshopController` (`/workshops`). Module khác tra tên /
 * chọn xưởng qua `lib/references/workshop-options`, không import feature này.
 */

export * from "./types";
export * from "./schemas";
export * from "./api";
export * from "./selectors";
export * from "./queries";
export * from "./mutations";
export * from "./lifecycle";
export * from "./errors";
