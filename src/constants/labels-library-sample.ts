/**
 * Tab "Mẫu" của Kho mẫu và màn soạn mẫu (docs 12 §4.13 bước 51–53, BR-30; BE `DesignLibrarySampleController`). Một mẫu
 * ghép nền, hình, chữ và bốn màu; studio tự xếp lên từng sản phẩm. Giới hạn theo BE `LibrarySampleRules`.
 */
import type { DesignLibraryKind } from "./labels-design-library";

export const SAMPLE_LAYOUTS = ["LABEL", "RING", "STAND", "BAND", "WORDS"] as const;
export type SampleLayout = (typeof SAMPLE_LAYOUTS)[number];
export const SAMPLE_FAMILIES = ["CUP", "BOWL", "BOX", "BAG"] as const;
export type SampleFamily = (typeof SAMPLE_FAMILIES)[number];
/** Bốn vai màu của mẫu. */
export const SAMPLE_COLOURS = ["A", "B", "C", "D"] as const;
export type SampleColour = (typeof SAMPLE_COLOURS)[number];
/** Màu của một nét: một trong bốn vai, hoặc để trống lộ nền sản phẩm. */
export const SAMPLE_INKS = [...SAMPLE_COLOURS, "PAPER"] as const;
export type SampleInk = (typeof SAMPLE_INKS)[number];
export const SAMPLE_FACES = [
  "sans",
  "block",
  "slab",
  "narrow",
  "elegant",
  "bookish",
  "friendly",
  "round",
  "brush",
  "script",
] as const;
export type SampleFace = (typeof SAMPLE_FACES)[number];
export const SAMPLE_LABEL_STYLES = ["ROUND", "PLAQUE"] as const;
export type SampleLabelStyle = (typeof SAMPLE_LABEL_STYLES)[number];
export const SAMPLE_ROLES = ["GROUND", "FRAME", "RING", "STAND", "BAND", "SAY"] as const;
export type SampleRole = (typeof SAMPLE_ROLES)[number];

/** Mỗi kiểu bố cục nhận những phần nào, mấy cái (BR-30). Thứ tự là thứ tự hiện trên màn soạn. */
export const SAMPLE_LAYOUT_ROLES: Readonly<
  Record<SampleLayout, readonly { role: SampleRole; min: number; max: number }[]>
> = {
  LABEL: [
    { role: "GROUND", min: 1, max: 1 },
    { role: "FRAME", min: 0, max: 4 },
    { role: "SAY", min: 0, max: 1 },
  ],
  RING: [{ role: "RING", min: 1, max: 1 }],
  STAND: [
    { role: "STAND", min: 1, max: 3 },
    { role: "SAY", min: 0, max: 1 },
  ],
  BAND: [
    { role: "BAND", min: 1, max: 1 },
    { role: "GROUND", min: 1, max: 1 },
  ],
  WORDS: [
    { role: "GROUND", min: 0, max: 1 },
    { role: "SAY", min: 0, max: 1 },
  ],
};
/** Phần chừa chỗ cho chữ bên trong: phải khai chỗ chữ. */
export const SAMPLE_ROLES_WITH_ROOM: readonly SampleRole[] = ["FRAME", "RING"];
/** Phần lấy từ tab nào của kho: nền lặp lấy ở Nền, còn lại ở Hình; câu trang trí lấy được cả ở Chữ. */
export const SAMPLE_ROLE_KINDS: Readonly<Record<SampleRole, readonly DesignLibraryKind[]>> = {
  GROUND: ["BACKGROUND"],
  FRAME: ["ELEMENT"],
  RING: ["ELEMENT"],
  STAND: ["ELEMENT"],
  BAND: ["ELEMENT"],
  SAY: ["ELEMENT", "TEXT"],
};

export const SAMPLE_LIMITS = {
  nameMax: 100,
  placeMax: 9999,
  /** Chữ và nền phải chênh sáng ít nhất chừng này (WCAG 1.4.11, BR-30). */
  minContrast: 3,
  /** Chỗ chữ trong khung, theo phần trăm bề rộng của hình. */
  roomWidth: { min: 10, max: 100 },
  roomHeight: { min: 10, max: 300 },
  roomBulge: { min: 2, max: 10 },
  /** Thứ tự của mẫu mới: đứng đầu danh sách, như BE. */
  newPlace: 0,
  newRoom: { width: 0.6, height: 0.4, bulge: 2.6 },
  newColours: { A: "#C8472F", B: "#27406B", C: "#E7A33A", D: "#1F5B49" },
} as const;

/** Trang vẽ thử của trang khách trả lời trong chừng này, quá thì coi như không có. */
export const SAMPLE_PREVIEW_READY_MS = 20_000;
/** Đang chỉnh thì đợi ngừng tay rồi mới vẽ lại. */
export const SAMPLE_PREVIEW_DELAY_MS = 400;
export const SAMPLE_PREVIEW_PATH = "/xem-thu-mau";

export const SAMPLE_STORAGE_KEYS = {
  config: "stockflow:admin:design-library:samples:config",
  columns: "stockflow:admin:design-library:samples:columns",
} as const;

export const SAMPLE_LAYOUT_LABELS: Readonly<Record<SampleLayout, string>> = {
  LABEL: "Nhãn giữa nền",
  RING: "Vòng quanh tên",
  STAND: "Hình dưới chân",
  BAND: "Dải ngang",
  WORDS: "Chỉ có chữ",
};
export const SAMPLE_FAMILY_LABELS: Readonly<Record<SampleFamily, string>> = {
  CUP: "Ly",
  BOWL: "Tô",
  BOX: "Hộp",
  BAG: "Túi",
};
export const SAMPLE_INK_LABELS: Readonly<Record<SampleInk, string>> = {
  A: "Màu chính",
  B: "Màu chữ",
  C: "Màu sáng",
  D: "Màu phụ",
  PAPER: "Để trống",
};
export const SAMPLE_FACE_LABELS: Readonly<Record<SampleFace, string>> = {
  sans: "Không chân",
  block: "Khối đậm",
  slab: "Chân vuông",
  narrow: "Hẹp",
  elegant: "Thanh lịch",
  bookish: "Chữ sách",
  friendly: "Thân thiện",
  round: "Tròn nét liền",
  brush: "Cọ vẽ",
  script: "Viết tay",
};
/** Phông của từng kiểu chữ, cùng bảng với trang khách (`FACES`). */
export const SAMPLE_FACE_FONTS: Readonly<Record<SampleFace, { code: string; bold: boolean }>> = {
  sans: { code: "be-vietnam-pro", bold: true },
  block: { code: "bungee", bold: false },
  slab: { code: "alfa-slab-one", bold: false },
  narrow: { code: "oswald", bold: true },
  elegant: { code: "yeseva-one", bold: false },
  bookish: { code: "playfair-display", bold: true },
  friendly: { code: "mali", bold: true },
  round: { code: "pacifico", bold: false },
  brush: { code: "lobster", bold: false },
  script: { code: "dancing-script", bold: true },
};
export const SAMPLE_LABEL_STYLE_LABELS: Readonly<Record<SampleLabelStyle, string>> = {
  ROUND: "Tròn",
  PLAQUE: "Góc lõm",
};
export const SAMPLE_ROLE_LABELS: Readonly<Record<SampleRole, string>> = {
  GROUND: "Nền",
  FRAME: "Khung quanh chữ",
  RING: "Vòng quanh tên",
  STAND: "Hình dưới chân",
  BAND: "Dải ngang",
  SAY: "Câu trang trí",
};

const upTo = ({ min, max }: { min: number; max: number }) => `Từ ${min} đến ${max}`;

export const LIBRARY_SAMPLE_LABELS = {
  tab: "Mẫu",
  createTooltip: "Ghép mẫu mới",
  emptyTitle: "Chưa có mẫu nào",
  emptyDescription: "Bấm Tạo mới để ghép nền, hình và chữ thành mẫu, rồi bấm Hiện để khách dùng.",
  col: {
    drawing: "Mẫu",
    name: "Tên",
    status: "Trạng thái",
    layout: "Kiểu bố cục",
    cupPlace: "Ly",
    bowlPlace: "Tô",
    boxPlace: "Hộp",
    bagPlace: "Túi",
    lastModifiedAt: "Cập nhật",
    actions: "Thao tác",
  },
  family: "Dùng cho",
  familyOnly: (family: string) => `Chỉ mẫu dùng cho ${family}`,
  notFor: (family: string) => `Không dùng cho ${family}`,
  pageOnlyNote: "Khoảng ngày cập nhật chỉ lọc trong trang đang xem.",
  duplicate: "Nhân bản",
  copyOf: (name: string) => `${name} (bản sao)`,
  deleteDescription:
    "Mẫu bị xoá hẳn khỏi kho, không lấy lại được. Muốn cất tạm thì bấm Ẩn. Thiết kế khách đã dùng mẫu này không đổi.",
  // Màn soạn
  createTitle: "Ghép mẫu",
  editTitle: (name: string) => `Mẫu ${name}`,
  notFoundTitle: "Không tìm thấy mẫu",
  notFoundDescription: "Mẫu đã bị xoá khỏi kho hoặc đường dẫn không đúng.",
  info: "Thông tin mẫu",
  name: "Tên mẫu",
  layout: "Kiểu bố cục",
  layoutHint: {
    LABEL: "Nền phủ quanh sản phẩm, tên quán nằm trên nhãn hoặc trong khung ở giữa.",
    RING: "Vòng lá, vòng hoa… ôm quanh tên quán, xung quanh để trống.",
    STAND: "Hình đứng thành hàng ở chân sản phẩm, tên quán ở trên.",
    BAND: "Hai dải nền trên và dưới, tên quán ở khoảng trống giữa.",
    WORDS: "Tên quán là chính, có nền phía sau hoặc không.",
  } satisfies Record<SampleLayout, string>,
  placements: "Dùng cho sản phẩm",
  placementsHint: "Số nhỏ đứng trước. Bằng nhau thì xếp theo tên.",
  place: (family: string) => `Thứ tự ở ${family}`,
  placeRange: "Số nguyên từ 0 đến 9999",
  colours: "Bốn màu",
  coloursHint: "Khách đổi được cả bộ màu. In ít màu thì mọi thứ in bằng Màu chữ.",
  pieces: "Nền và hình",
  piecesHint: "Mẫu giữ bản sao của hình. Sửa hình trong kho không làm đổi mẫu.",
  optional: "không bắt buộc",
  add: (role: string) => `Chọn ${role.toLocaleLowerCase("vi")}`,
  addMore: "Thêm hình",
  change: "Đổi",
  removePiece: (name: string) => `Bỏ ${name}`,
  movePieceUp: (name: string) => `Đưa ${name} lên trước`,
  inkOf: (index: number) => `Màu ${index}`,
  useOwnColours: "Lấy màu gốc của hình",
  room: "Chỗ cho chữ",
  roomHint: "Khung nét đứt là chỗ tên quán được nằm.",
  roomWidth: "Rộng",
  roomHeight: "Cao",
  roomBulge: "Độ vuông",
  roomRange: {
    width: upTo(SAMPLE_LIMITS.roomWidth),
    height: upTo(SAMPLE_LIMITS.roomHeight),
    bulge: `${upTo(SAMPLE_LIMITS.roomBulge)}; 2 là tròn`,
  },
  words: "Chữ và nhãn",
  face: "Kiểu chữ tên quán",
  nameInk: "Màu tên quán",
  lineInk: "Màu dòng nhỏ",
  labelStyle: "Dáng nhãn",
  labelFill: "Nền nhãn",
  labelLine: "Viền nhãn",
  spaced: "Xếp hình cách nhau (tắt: liền mép)",
  saySmall: "Câu trang trí là hình nhỏ (tắt: to như tên quán)",
  // Hộp chọn hình
  pickTitle: (role: string) => `Chọn ${role.toLocaleLowerCase("vi")}`,
  pickSource: "Lấy từ",
  pickFromSamples: "Mẫu khác",
  pickSearch: "Tìm theo tên…",
  pickEmpty: "Không có hình nào khớp.",
  pickFailed: "Chưa tải được hình.",
  pickRetry: "Thử lại",
  pickClose: "Đóng",
  frameSet: (name: string, count: number) => `Bộ khung của ${name} (${count})`,
  pieceOf: (piece: string, sample: string) => `${piece}, của mẫu ${sample}`,
  hiddenItem: "đang ẩn",
  // Xem thử
  preview: "Xem thử",
  previewHint: "Vẽ bằng đúng máy vẽ của trang khách, với tên quán giả.",
  previewWords: { name: "Quán Nhà Mây", line: "Cà phê & trà sữa" },
  previewOneInk: "In một màu",
  previewOff: "Chưa khai địa chỉ trang khách nên không có hình xem thử. Mẫu vẫn lưu được.",
  previewLost: "Chưa kết nối được trang khách để vẽ thử. Mẫu vẫn lưu được.",
  previewFailed: "Chưa vẽ được mẫu này.",
  previewRetry: "Thử lại",
  previewIncomplete: "Chọn đủ hình và loại sản phẩm để xem thử.",
  previewDrawing: "Đang vẽ…",
  previewFrame: "Trang vẽ thử mẫu",
  previewReason: {
    FAMILY: "Không dùng",
    NO_ROOM: "Không vừa sản phẩm này",
  },
  previewOf: (family: string) => `Mẫu trên ${family}`,
  // Vì sao chưa lưu được
  problems: {
    name: "Nhập tên mẫu.",
    nameLong: "Tên mẫu tối đa 100 ký tự.",
    placements: "Chọn ít nhất một loại sản phẩm.",
    needs: (role: string) => `Chọn ${role.toLocaleLowerCase("vi")}.`,
    lettersOnWhite: "Màu chữ quá nhạt trên nền trắng.",
    wordsOnWhite: "Màu này quá nhạt trên nền trắng.",
    wordsOnLabel: "Màu này quá gần màu nhãn, khó đọc.",
    frameOnPaper: "Có khung thì nền nhãn phải để trống.",
  },
  serverProblem: (place: string, message: string) => `${place}: ${message}`,
  // Lưu: các câu khác dùng chung với màn soạn mẫu chữ
  savedDraft: "Đã lưu nháp. Khách chưa thấy mẫu này.",
  savedShown: "Đã lưu. Khách thấy bản mới ở lần mở studio kế tiếp.",
  leaveDescription: "Mẫu có thay đổi chưa lưu. Rời trang thì mất các thay đổi này.",
} as const;
