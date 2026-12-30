/**
 * Thông tin in trên dòng (FE-02 §B9 `LinePrint`, BO-15): một dòng "cách in · kiểu vùng in · màu (bản)", ngày làm chỉ ở
 * dòng đơn sản xuất, huy hiệu "Dưới tối thiểu" khi BE báo — không chặn, không đổi giá; khối null → không hiện gì.
 */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PRODUCTION_ORDER_PERMISSIONS } from "@/constants";
import { PRODUCTION_PLATE_LABELS } from "@/constants/labels-plate-set";
import { linePrintField } from "@/lib/domain/line-print";
import { mockProductionApi, renderProductionScreen } from "@/test/production-screen";
import { LinePrintFacts } from "@/components/backoffice/LinePrintFacts";
import { TooltipProvider } from "@/components/ui/tooltip";

import { productionOrder } from "../__fixtures__/production-order";
import { LinesCard } from "../components/detail/LinesCard";
import { productionOrderLineDto } from "../schemas";

afterEach(() => vi.restoreAllMocks());

const PRINT = {
  methodCode: "SCREEN",
  methodName: "In lụa",
  layout: "ONE_SIDE",
  colourCount: 2,
  plateCount: 3,
  minOrderQuantity: 1000,
  leadTimeDays: 5,
  belowMinimum: true,
};

const show = (print: Parameters<typeof LinePrintFacts>[0]["print"]) =>
  render(
    <TooltipProvider>
      <LinePrintFacts print={print} />
    </TooltipProvider>,
  );

describe("LinePrintFacts", () => {
  it("dòng in + ngày làm + 'Dưới tối thiểu' có tooltip 'Tối thiểu 1.000 cái'", async () => {
    show(PRINT);
    expect(screen.getByText("In lụa · Một mặt · 2 màu (3 bản)")).toBeInTheDocument();
    expect(screen.getByText("khoảng 5 ngày làm việc")).toBeInTheDocument();
    await userEvent.setup().hover(screen.getByText("Dưới tối thiểu"));
    expect((await screen.findAllByText("Tối thiểu 1.000 cái")).length).toBeGreaterThan(0);
  });

  it("belowMinimum null / false → không huy hiệu; không ngày làm → không hiện", () => {
    show({ ...PRINT, belowMinimum: null, leadTimeDays: null });
    expect(screen.queryByText("Dưới tối thiểu")).not.toBeInTheDocument();
    expect(screen.queryByText(/ngày làm việc/)).not.toBeInTheDocument();
  });

  it("hộp nói rõ in mặt nào", () => {
    show({ ...PRINT, layout: "FULL_WRAP", modelKind: "parametric-box" });
    expect(screen.getByText("In lụa · Cả sáu mặt · 2 màu (3 bản)")).toBeInTheDocument();
  });

  it("kiểu vùng in lạ → hiện nguyên mã; khối null → không hiện gì", () => {
    show({ ...PRINT, layout: "SPIRAL", belowMinimum: false });
    expect(screen.getByText("In lụa · SPIRAL · 2 màu (3 bản)")).toBeInTheDocument();
    const { container } = render(<LinePrintFacts print={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("CustomerSkuPrint (chỉ năm trường) đọc được, ba trường sau → null", () => {
    const parsed = linePrintField.parse({
      methodCode: "PAD",
      methodName: "In tampon",
      layout: "TWO_SIDES",
      colourCount: 1,
      plateCount: 1,
    });
    expect(parsed).toMatchObject({
      minOrderQuantity: null,
      leadTimeDays: null,
      belowMinimum: null,
    });
    expect(linePrintField.parse(undefined)).toBeNull();
  });
});

describe("Dòng đơn sản xuất — thông tin in dưới SKU", () => {
  it("hiện cách in và cảnh báo dưới tối thiểu ngay ở ô SKU", async () => {
    mockProductionApi([PRODUCTION_ORDER_PERMISSIONS.read]);
    const line = productionOrderLineDto.parse({ ...productionOrder().lines[0], print: PRINT });
    renderProductionScreen(<LinesCard order={productionOrder({ lines: [line] })} />);
    const row = (await screen.findByText("CUS-TEE-001")).closest("tr") as HTMLElement;
    expect(within(row).getByText("In lụa · Một mặt · 2 màu (3 bản)")).toBeInTheDocument();
    expect(within(row).getByText("Dưới tối thiểu")).toBeInTheDocument();
  });

  it("khuôn ở xưởng khác: chỉ nhắc khi đơn còn in, đơn đã nhập đủ thì thôi", async () => {
    mockProductionApi([PRODUCTION_ORDER_PERMISSIONS.read]);
    const line = productionOrderLineDto.parse({
      ...productionOrder().lines[0],
      plate: {
        setId: "77777777-0000-4000-8000-000000000001",
        status: "IN_USE",
        expired: false,
        holderName: "Xưởng số 2",
        keepUntil: "2028-06-24",
      },
      plateHolderDiffers: true,
    });
    const { unmount } = renderProductionScreen(
      <LinesCard order={productionOrder({ status: "SENT", lines: [line] })} />,
    );
    expect(await screen.findByText(PRODUCTION_PLATE_LABELS.holderDiffers)).toBeInTheDocument();
    unmount();
    renderProductionScreen(
      <LinesCard order={productionOrder({ status: "RECEIVED", lines: [line] })} />,
    );
    expect(await screen.findByText(/Xưởng số 2/)).toBeInTheDocument();
    expect(screen.queryByText(PRODUCTION_PLATE_LABELS.holderDiffers)).not.toBeInTheDocument();
  });

  it("khuôn đang được xưởng khác dùng để in: nhắc theo BE, kể cả khi khuôn giữ ở xưởng của đơn", async () => {
    mockProductionApi([PRODUCTION_ORDER_PERMISSIONS.read]);
    const lineOf = (plateInUseElsewhere: boolean) =>
      productionOrderLineDto.parse({
        ...productionOrder().lines[0],
        plate: { setId: "77777777-0000-4000-8000-000000000001", status: "IN_USE", expired: false },
        plateHolderDiffers: false,
        plateInUseElsewhere,
      });
    const { unmount } = renderProductionScreen(
      <LinesCard order={productionOrder({ status: "DRAFT", lines: [lineOf(true)] })} />,
    );
    expect(await screen.findByText(PRODUCTION_PLATE_LABELS.inUseElsewhere)).toBeInTheDocument();
    unmount();
    renderProductionScreen(
      <LinesCard order={productionOrder({ status: "DRAFT", lines: [lineOf(false)] })} />,
    );
    expect(await screen.findByText("CUS-TEE-001")).toBeInTheDocument();
    expect(screen.queryByText(PRODUCTION_PLATE_LABELS.inUseElsewhere)).not.toBeInTheDocument();
  });
});
