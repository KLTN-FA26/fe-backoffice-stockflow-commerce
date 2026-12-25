/** Năm mẫu chữ giả, mỗi nhóm một mẫu, lấy từ bộ 50 mẫu của kho (docs 12 §4.13): 1–4 màu, 2–4 phần. */

/** Một phần của mẫu chữ, như BE `TextTemplate.Part`. */
export interface MockTextPart {
  content: string;
  fontCode: string;
  sizePt: number;
  bold: boolean;
  italic: boolean;
  align: "left" | "center" | "right";
  letterSpacingEm: number;
  lineHeight: number;
  slot: number;
  outline?: { slot: number; widthMm: number };
  xMm: number;
  yMm: number;
}

/** Thứ tự nhóm, tên, màu, các phần. */
export const TEXT_SEED: readonly [number, string, string[], MockTextPart[]][] = [
  [
    1,
    "Cảm ơn bạn đã ghé",
    ["#9C3D1B", "#274B38"],
    [
      {
        content: "Cảm ơn",
        fontCode: "great-vibes",
        sizePt: 74,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1.2,
        slot: 0,
        xMm: 0,
        yMm: -0.69,
      },
      {
        content: "BẠN ĐÃ GHÉ QUÁN",
        fontCode: "be-vietnam-pro",
        sizePt: 13,
        bold: true,
        italic: false,
        align: "center",
        letterSpacingEm: 0.22,
        lineHeight: 1.3,
        slot: 1,
        xMm: 1.72,
        yMm: 13.37,
      },
    ],
  ],
  [
    2,
    "Cà phê mỗi ngày",
    ["#4A2412", "#E8842B"],
    [
      {
        content: "CÀ PHÊ",
        fontCode: "alfa-slab-one",
        sizePt: 54,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1.25,
        slot: 0,
        xMm: 0,
        yMm: -3.91,
      },
      {
        content: "mỗi ngày",
        fontCode: "dancing-script",
        sizePt: 42,
        bold: true,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1.25,
        slot: 1,
        xMm: 12.46,
        yMm: 6.55,
      },
    ],
  ],
  [
    3,
    "Chúc mừng năm mới",
    ["#C4161C", "#D9961A"],
    [
      {
        content: "NĂM MỚI",
        fontCode: "alfa-slab-one",
        sizePt: 46,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1.3,
        slot: 0,
        xMm: 0,
        yMm: 8.01,
      },
      {
        content: "Chúc mừng",
        fontCode: "great-vibes",
        sizePt: 54,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1.2,
        slot: 1,
        xMm: -8.42,
        yMm: -7.13,
      },
    ],
  ],
  [
    4,
    "SALE bậc thang",
    ["#D7263D", "#F46036", "#F2B705", "#1B998B"],
    [
      {
        content: "S",
        fontCode: "bungee",
        sizePt: 64,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1,
        slot: 0,
        xMm: -21.97,
        yMm: -10.5,
      },
      {
        content: "A",
        fontCode: "bungee",
        sizePt: 64,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1,
        slot: 1,
        xMm: -7.39,
        yMm: -3.5,
      },
      {
        content: "L",
        fontCode: "bungee",
        sizePt: 64,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1,
        slot: 2,
        xMm: 7.7,
        yMm: 3.5,
      },
      {
        content: "E",
        fontCode: "bungee",
        sizePt: 64,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0,
        lineHeight: 1,
        slot: 3,
        xMm: 21.92,
        yMm: 10.5,
      },
    ],
  ],
  [
    5,
    "Tiệm Mộc",
    ["#2A2622"],
    [
      {
        content: "TIỆM MỘC",
        fontCode: "yeseva-one",
        sizePt: 40,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0.06,
        lineHeight: 1.2,
        slot: 0,
        xMm: 0,
        yMm: -3.87,
      },
      {
        content: "cà phê rang tại chỗ",
        fontCode: "be-vietnam-pro",
        sizePt: 14.5,
        bold: false,
        italic: false,
        align: "center",
        letterSpacingEm: 0.16,
        lineHeight: 1.2,
        slot: 0,
        xMm: -0.07,
        yMm: 9.27,
      },
    ],
  ],
];
