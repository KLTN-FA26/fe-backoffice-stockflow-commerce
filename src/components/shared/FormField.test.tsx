import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Fact, FactGrid } from "./DetailPanel";
import { FIELD_HINT_CLASS, FIELD_LABEL_CLASS, FormField, fieldA11y } from "./FormField";
import { ProfileFact, ProfileFrame } from "./ObjectPage";

/** GIAO-DIEN G1 (03/12/2026): three sizes in the content area, labels in the primary ink, values never cut. */
describe("readable fields and facts", () => {
  it("labels the input in the secondary ink at 13px (values stay primary) and keeps the hint readable", () => {
    render(
      <FormField id="f" label="Số thùng" hint="= 1.000 cái">
        <input {...fieldA11y("f", undefined, true)} />
      </FormField>,
    );
    const input = screen.getByLabelText("Số thùng");
    expect(input).toHaveAccessibleDescription("= 1.000 cái");
    expect(screen.getByText("Số thùng").className).toBe(FIELD_LABEL_CLASS);
    expect(FIELD_LABEL_CLASS).toContain("text-ink-secondary");
    expect(screen.getByText("= 1.000 cái").className).toBe(FIELD_HINT_CLASS);
    expect(FIELD_HINT_CLASS).not.toContain("ink-tertiary");
  });

  it("shows a long profile value whole instead of cutting it", () => {
    const address = "Số 12 đường Nguyễn Văn Linh, Phường Tân Phong, Quận 7, TP Hồ Chí Minh";
    render(
      <ProfileFrame label="Hồ sơ">
        <ProfileFact label="Địa chỉ giao">{address}</ProfileFact>
      </ProfileFrame>,
    );
    const value = screen.getByText(address);
    expect(value).not.toHaveClass("truncate");
    expect(value).toHaveClass("break-words", "text-sm");
  });

  it("reads panel facts as label then value", () => {
    render(
      <FactGrid>
        <Fact label="Tổng có thuế">24.420.312 ₫</Fact>
      </FactGrid>,
    );
    expect(screen.getByText("Tổng có thuế").tagName).toBe("DT");
    expect(screen.getByText("24.420.312 ₫")).toHaveClass("text-sm");
  });
});
