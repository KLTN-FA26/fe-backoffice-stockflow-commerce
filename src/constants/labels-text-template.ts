/** Màn soạn mẫu chữ của Kho mẫu (docs 12 §4.13, BR-28). Giới hạn theo BE `TextTemplateRules`. */
export const TEXT_TEMPLATE_LIMITS = {
  maxParts: 40,
  maxColours: 6,
  contentMax: 500,
  sizePt: { min: 4, max: 400 },
  spacingPercent: { min: -20, max: 200 },
  lineHeight: { min: 0.5, max: 3 },
  outlineMm: { min: 0.1, max: 5 },
  positionMm: { min: -500, max: 500 },
  /** Mũi tên dời 0,5 mm, giữ Shift dời 5 mm. */
  nudgeMm: 0.5,
  nudgeFarMm: 5,
  newOutlineMm: 0.6,
  newColour: "#1A1B18",
  /** Kiểu của phần vừa thêm. */
  newPart: {
    fontCode: "be-vietnam-pro",
    sizePt: 24,
    bold: true,
    italic: false,
    align: "center",
    letterSpacingEm: 0,
    lineHeight: 1.2,
  },
} as const;

/** Phông viết liền nét: tách chữ thì nét nối giữa các chữ có thể hở. */
export const JOINED_FONT_CODES: readonly string[] = [
  "dancing-script",
  "great-vibes",
  "lobster",
  "pacifico",
];

const between = ({ min, max }: { min: number; max: number }, unit = "") =>
  `Từ ${String(min).replace(".", ",")} đến ${String(max).replace(".", ",")}${unit}`;

export const TEXT_TEMPLATE_LABELS = {
  createTitle: "Soạn mẫu chữ",
  editTitle: (name: string) => `Mẫu chữ ${name}`,
  notFoundTitle: "Không tìm thấy mẫu chữ",
  notFoundDescription: "Mẫu đã bị xoá khỏi kho hoặc đường dẫn không đúng.",
  info: "Thông tin mẫu",
  // Khung soạn
  canvas: "Khung soạn mẫu",
  canvasHint:
    "Bấm vào chữ để chọn, kéo để dời, kéo góc để đổi cỡ. Phím mũi tên dời 0,5 mm, giữ Shift dời 5 mm.",
  canvasEmpty: "Mẫu chưa có chữ. Bấm Thêm phần chữ để bắt đầu.",
  loadingFonts: "Đang tải phông chữ…",
  part: (content: string) => `Phần chữ ${content}`,
  resize: "Kéo để đổi cỡ chữ",
  addPart: "Thêm phần chữ",
  newContent: "Chữ mới",
  undo: "Hoàn tác",
  redo: "Làm lại",
  summary: (parts: number, colours: number, fonts: number) =>
    `${parts} phần · ${colours} màu · ${fonts} phông`,
  // Bảng thuộc tính
  parts: "Các phần chữ",
  panel: "Phần đang chọn",
  panelEmpty: "Chọn một phần chữ trên khung hoặc trong danh sách để sửa.",
  content: "Nội dung",
  font: "Phông chữ",
  size: "Cỡ chữ",
  bold: "Đậm",
  italic: "Nghiêng",
  noBold: "Phông này không có kiểu đậm",
  noItalic: "Phông này không có kiểu nghiêng",
  align: "Canh lề",
  aligns: { left: "Trái", center: "Giữa", right: "Phải" },
  colour: "Màu chữ",
  otherColour: (label: string) => `${label}: chọn màu khác`,
  pickColour: (label: string, colour: string) => `${label}: ${colour}`,
  outline: "Viền chữ",
  outlineColour: "Màu viền",
  outlineWidth: "Độ dày viền",
  spacing: "Giãn chữ",
  lineHeight: "Giãn dòng",
  sizeRange: between(TEXT_TEMPLATE_LIMITS.sizePt, " pt"),
  spacingRange: between(TEXT_TEMPLATE_LIMITS.spacingPercent, "%"),
  lineHeightRange: between(TEXT_TEMPLATE_LIMITS.lineHeight),
  outlineRange: between(TEXT_TEMPLATE_LIMITS.outlineMm, " mm"),
  split: "Tách từng chữ cái",
  splitHint: "Mỗi chữ thành một phần, giữ nguyên chỗ, để tô mỗi chữ một màu.",
  splitJoined: "Phông này viết liền nét: tách ra thì nét nối giữa các chữ có thể bị hở.",
  splitTooMany: `Tách ra thì mẫu quá ${TEXT_TEMPLATE_LIMITS.maxParts} phần.`,
  duplicate: "Nhân bản",
  raise: "Đưa lên trên",
  lower: "Đưa xuống dưới",
  remove: "Xoá phần này",
  // Lưu
  saveDraft: "Lưu nháp",
  save: "Lưu",
  show: "Hiện trong studio",
  savedDraft: "Đã lưu nháp. Khách chưa thấy mẫu này.",
  savedShown: "Đã lưu. Khách thấy bản mới ở lần mở studio kế tiếp.",
  nothingToSave: "Chưa có gì thay đổi",
  problems: {
    empty: "Mẫu cần ít nhất một phần chữ.",
    tooManyParts: `Mẫu có tối đa ${TEXT_TEMPLATE_LIMITS.maxParts} phần chữ.`,
    tooManyColours: (count: number) =>
      `Mẫu đang dùng ${count} màu, tối đa ${TEXT_TEMPLATE_LIMITS.maxColours} màu.`,
    blank: "Có phần chữ chưa có nội dung.",
  },
  conflict: "Mẫu vừa được người khác sửa. Tải bản mới thì các thay đổi chưa lưu ở đây sẽ mất.",
  reload: "Tải bản mới",
  // Rời trang
  leaveTitle: "Bỏ các thay đổi chưa lưu?",
  leaveDescription: "Mẫu chữ này có thay đổi chưa lưu. Rời trang thì các thay đổi sẽ mất.",
  leave: "Bỏ thay đổi",
  stay: "Tiếp tục soạn",
} as const;
