import { describe, expect, it } from "vitest";

import { WAITING_ON_LABELS } from "@/constants/labels-assistant";

import { nextStepsFixture } from "./__fixtures__/contract";
import { nextStepsDto } from "./schemas";
import { labelOf } from "./selectors";

/**
 * Quyết định 2: `ACCOUNTANT` / `SALES_MANAGER` là giá trị enum `waitingOn` của BE (bộ phận phải làm tiếp), không phải
 * gate theo vai trò — chỉ đổi thành nhãn để hiện.
 */
describe("waitingOn — nhãn của hai giá trị trùng tên mã vai trò", () => {
  it.each([
    ["ACCOUNTANT", "Chờ Kế toán"],
    ["SALES_MANAGER", "Chờ Quản lý kinh doanh"],
  ])("%s → %s", (value, label) => {
    const [first, ...rest] = nextStepsFixture.blockers;
    const parsed = nextStepsDto.parse({
      ...nextStepsFixture,
      blockers: [{ ...first, waitingOn: value }, ...rest],
    });
    expect(labelOf(WAITING_ON_LABELS, parsed.blockers[0]?.waitingOn ?? null)).toBe(label);
  });
});
