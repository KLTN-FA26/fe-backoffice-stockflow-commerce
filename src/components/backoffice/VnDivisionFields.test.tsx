import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { VnDivisionFields } from "./VnDivisionFields";

import type { VnDivisionFieldsText } from "./VnDivisionFields";
import type { VnDivisionChoice } from "./VnProvinceCombobox";

/** The public divisions API, served by the test instead of the network. */
const PROVINCES = [
  { code: 1, name: "Thành phố Hà Nội", codename: "ha_noi" },
  { code: 79, name: "Thành phố Hồ Chí Minh", codename: "ho_chi_minh" },
];
const WARDS = [{ code: 26734, name: "Phường Sài Gòn", codename: "phuong_sai_gon" }];
const lists = vi.hoisted(() => ({ provincesFail: false }));
vi.mock("@/lib/references/vn-divisions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/references/vn-divisions")>()),
  useVnProvinces: () => ({
    data: lists.provincesFail ? undefined : PROVINCES,
    isPending: false,
    isError: lists.provincesFail,
    refetch: vi.fn(),
  }),
  useVnWards: (code: number | null) => ({
    data: code === 79 ? WARDS : undefined,
    isPending: code === null,
    isError: false,
    refetch: vi.fn(),
  }),
}));

const TEXT: VnDivisionFieldsText = {
  province: { label: "Tỉnh / thành", placeholder: "Chọn tỉnh / thành", search: "Gõ tên tỉnh" },
  ward: {
    label: "Phường / xã",
    placeholder: "Chọn phường / xã",
    needsProvince: "Chọn tỉnh / thành trước",
    search: "Gõ tên phường",
  },
  loading: "Đang tải danh sách…",
  empty: "Không có mục khớp.",
  failed: "Không tải được danh sách.",
  retry: "Thử lại",
  manualNotice: "Không tải được danh mục — nhập tay tên tỉnh và phường.",
};
const EMPTY: VnDivisionChoice = { code: "", name: "" };

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  lists.provincesFail = false;
});

/** Holds the two values the way a form does: a new province empties the ward. */
function Harness({ withManual = false }: { withManual?: boolean }) {
  const [province, setProvince] = useState(EMPTY);
  const [ward, setWard] = useState(EMPTY);
  return (
    <>
      <VnDivisionFields
        ids={{ province: "province", ward: "ward" }}
        text={TEXT}
        province={province}
        ward={ward}
        onProvinceChange={(next) => {
          setProvince(next);
          setWard(EMPTY);
        }}
        onWardChange={setWard}
        clearable
        manual={
          withManual
            ? {
                province: () => <input aria-label="Tỉnh nhập tay" />,
                ward: () => <input aria-label="Phường nhập tay" />,
              }
            : undefined
        }
      />
      <output>{`${province.code}|${province.name}|${ward.code}|${ward.name}`}</output>
    </>
  );
}

async function pick(label: string, search: string, option: string) {
  const user = userEvent.setup();
  await user.type(screen.getByRole("combobox", { name: label }), search);
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("VnDivisionFields — tỉnh rồi phường / xã của tỉnh đó", () => {
  it("phường / xã khoá tới khi chọn tỉnh; chọn tỉnh rồi phường trả cả mã lẫn tên", async () => {
    render(<Harness />);
    expect(screen.getByRole("combobox", { name: "Phường / xã" })).toBeDisabled();
    await pick("Tỉnh / thành", "ho chi minh", "Thành phố Hồ Chí Minh");
    expect(screen.getByRole("combobox", { name: "Phường / xã" })).toBeEnabled();
    await pick("Phường / xã", "sai gon", "Phường Sài Gòn");
    expect(screen.getByRole("status")).toHaveTextContent(
      "79|Thành phố Hồ Chí Minh|26734|Phường Sài Gòn",
    );
  });

  it("danh sách tỉnh lỗi, có ô nhập tay → báo và thay cả hai ô bằng ô của nơi dùng", () => {
    lists.provincesFail = true;
    render(<Harness withManual />);
    expect(screen.getByText(TEXT.manualNotice ?? "")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tỉnh nhập tay" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Phường nhập tay" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Tỉnh / thành" })).toBeNull();
  });

  it("danh sách tỉnh lỗi, không có ô nhập tay → giữ ô chọn, 'Thử lại' trong danh sách", async () => {
    lists.provincesFail = true;
    render(<Harness />);
    expect(screen.queryByText(TEXT.manualNotice ?? "")).toBeNull();
    await userEvent.type(screen.getByRole("combobox", { name: "Tỉnh / thành" }), "h");
    expect(
      await screen.findByRole("option", { name: `${TEXT.failed} ${TEXT.retry}` }),
    ).toBeInTheDocument();
  });
});
