/**
 * Câu tiếng Việt khi nạp, đo và kiểm file 3D `.glb` của cấu hình in (module 12). Chép nguyên văn từ
 * storefront (`engine/model3d/*`), nơi các câu này đã được review cho người dựng model. Hàm dựng câu
 * nhận giá trị thuần (tầng `constants` không import gì từ phần còn lại của `src/`).
 */

const mm = (n: number) => `${Math.round(n * 10) / 10} mm`;
const decimal = (n: number) => String(n).replace(".", ",");
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Câu báo lỗi khi đo model (mỗi câu gắn một `ModelIssueCode`). */
export const MODEL3D_ISSUE_MESSAGES = {
  noPrintMesh: () =>
    "Không tìm thấy phần in nào. Model cần object tên print:BODY (ly), hoặc print:FRONT, print:BACK, print:LEFT, print:RIGHT (túi), hoặc bốn mặt đó cùng print:TOP và print:BOTTOM (hộp).",
  invalidGeometry: (name: string, reason: string) => `${name} không dùng được: ${reason}.`,
  coneCloses: (name: string, where: "base" | "rim") =>
    where === "base"
      ? `Mặt nón của ${name} đóng lại trước khi tới đáy (Y = 0), không dựng được cả ly từ dải này.`
      : `Mặt nón của ${name} đóng lại trước khi tới miệng ly, không dựng được cả ly từ dải này.`,
  facesInward: (name: string) =>
    `Mặt của ${name} đang quay vào trong nên sẽ hiện như một lỗ trên model. Trong Blender: vào Edit Mode, chọn tất cả (A), rồi Mesh > Normals > Recalculate Outside.`,
  nameNearMiss: (name: string, expected: string) =>
    `Object "${name}" trông như phần in nhưng tên chưa đúng, nên không được nhận. Hãy đặt tên chính xác là "${expected}" (Blender tự thêm .001 khi hai object trùng tên).`,
  printOnParent: (name: string) =>
    `${name} đang đặt trên một object cha chứa các phần in khác. Hãy đặt tên print: cho chính object mesh, không đặt cho object chứa chúng.`,
  materialMissing: (name: string, expected: string) =>
    `${name} chưa ghi chất liệu: đặt tên vật liệu của phần in là "stock:<mã>", ví dụ ${expected}.`,
  materialUnknown: (name: string, found: string, allowed: string) =>
    `Chất liệu "${found}" của ${name} không có trong danh sách. Dùng một trong: ${allowed}.`,
  materialMismatch: (names: string) =>
    `Các mặt in không cùng chất liệu (${names}): mọi mặt in của một sản phẩm dùng chung một chất liệu.`,
  multiMaterial: (name: string) =>
    `${name} có nhiều vật liệu: dùng một vật liệu cho phần in (một object chỉ gồm một mesh).`,
  gussetMismatch: (sideName: string, sideMm: number, planesMm: number) =>
    `Độ sâu hông đo từ ${sideName} là ${mm(sideMm)}, nhưng khoảng cách giữa mặt trước và mặt sau là ${mm(planesMm)} (cho phép lệch 0,5 mm). Số đo lấy theo mặt hông.`,
  bagIncomplete: () =>
    "Chưa đủ mặt để đo cả túi: cần print:FRONT và print:BACK, hoặc một mặt hông (print:LEFT / print:RIGHT) cùng mặt trước hoặc sau. Kích thước từng mặt vẫn đọc được.",
  boxIncomplete: () =>
    "Chưa đủ mặt để đo cả hộp: cần đủ sáu mặt print:TOP, print:FRONT, print:BACK, print:LEFT, print:RIGHT, print:BOTTOM. Kích thước từng mặt vẫn đọc được.",
  duplicatePrintMesh: (name: string) =>
    `Có nhiều hơn một object tên ${name}. Mỗi vùng in chỉ được có một object.`,
  mixedKinds: () =>
    "Model vừa có print:BODY (ly) vừa có mặt túi hoặc mặt hộp (print:FRONT, BACK, LEFT, RIGHT, TOP, BOTTOM). Mỗi model chỉ là một loại: ly, túi hoặc hộp.",
  badUnits: (name: string, heightMm: number, [min, max]: readonly [number, number]) =>
    `Chiều cao của ${name} đọc ra ${mm(heightMm)}, ngoài khoảng ${min}–${max} mm. Có thể file dựng sai đơn vị (cần 1 đơn vị = 1 mét).`,
  notRevolved: (name: string, detail: string) =>
    `${name} không phải mặt tròn xoay khép kín quanh trục Y đi qua gốc tọa độ (${detail}; cho phép 0,5 mm). Phần in của ly phải là một vòng khép kín hình nón cụt có tâm ở trục Y.`,
  tooCoarse: (name: string, edges: number, min: number) =>
    `${name} chỉ có ${edges} cạnh quanh thân, cần ít nhất ${min}. Hãy tăng số cạnh để thân ly tròn.`,
  notPlanar: (name: string, deviationMm: number) =>
    `${name} không phẳng (các điểm lệch nhau ${mm(deviationMm)}, cho phép 0,5 mm). Mặt in phải nằm trên một mặt phẳng: mặt trước/sau vuông góc trục Z, hai mặt bên vuông góc trục X.`,
  notLevel: (name: string, deviationMm: number, allowedMm: number) =>
    `${name} không nằm ngang (các điểm cao thấp lệch nhau ${mm(deviationMm)}, cho phép ${decimal(allowedMm)} mm). Mặt nắp và mặt đáy của hộp phải là một mặt phẳng nằm ngang, vuông góc trục Y.`,
  notRectangular: (name: string, allowedMm: number) =>
    `${name} không phải hình chữ nhật (sai số quá ${decimal(allowedMm)} mm). Mặt in của túi và hộp phải là hình chữ nhật.`,
  tooManyTriangles: (count: number, max: number) =>
    `Model có ${count} tam giác, nhiều hơn mức cho phép ${max}. Hãy giảm độ chi tiết của model.`,
  fileTooLarge: (bytes: number, maxBytes: number) =>
    `File nặng ${Math.round((bytes / 1024 / 1024) * 10) / 10} MB, vượt mức ${maxBytes / 1024 / 1024} MB.`,
  notFacingFront: (name: string) => `${name} đang quay về -Z. Mặt trước phải nhìn về +Z.`,
  lidMissing: () =>
    'File chưa có object tên "lid" nên khách chỉ xem được hộp đóng. Muốn mở được nắp: đặt một Empty tên lid ở bản lề (giữa mép trên phía sau của hộp), rồi cho print:TOP và các phần đi theo nắp làm con của nó.',
  lidWithoutTop: () =>
    'print:TOP không nằm dưới object "lid" nên khi mở nắp, hình in của nắp đứng yên ở chỗ cũ. Hãy cho print:TOP làm con của lid.',
  lidHingeOff: (detail: string) =>
    `Object "lid" chưa đặt đúng bản lề nên nắp sẽ mở lệch: ${detail}. Gốc của lid phải ở giữa mép trên phía sau của hộp, và không xoay khi nắp đóng.`,
  baseNotAtZero: (minYMm: number) =>
    `Đáy model nằm ở Y = ${mm(minYMm)}, cần ở Y = 0. Viewer sẽ đặt model lệch so với mặt sàn.`,
} as const;

/** Phần chi tiết ghép vào câu `notRevolved`, và lý do một mesh in không đo được. */
export const MODEL3D_MEASURE_DETAILS = {
  coneDeviation: (deviationMm: number) =>
    `có điểm lệch ${Math.round(deviationMm * 10) / 10} mm so với mặt nón`,
  zeroRadius: "bán kính vòng bằng 0",
  ringHole: (holeDeg: number) => `vòng bị hở một đoạn ${Math.round(holeDeg)}°`,
  hingeAt: (yMm: number, zMm: number, wantedYMm: number, wantedZMm: number) =>
    `gốc ở Y = ${mm(yMm)}, Z = ${mm(zMm)}, cần ở Y = ${mm(wantedYMm)}, Z = ${mm(wantedZMm)}`,
  lidTurned: (deg: number) => `đang xoay ${Math.round(deg)}° so với lúc nắp đóng`,
  noMesh: "không chứa mesh nào",
  noVertices: "không có đỉnh nào",
  noTriangles: "không có tam giác nào",
  badCoordinates: "có toạ độ không hợp lệ (NaN hoặc vô hạn)",
} as const;

/** Câu khi so một mesh in của file với mẫu (`templateDifferences`). */
export const MODEL3D_DIFFERENCE_MESSAGES = {
  value: (label: string, fileMm: number, templateMm: number) =>
    `${label}: file ${round2(fileMm)} mm, mẫu ${round2(templateMm)} mm`,
  bandTopY: "Y đỉnh thân in",
  bandBottomY: "Y đáy thân in",
  bandTopDiameter: "đường kính đỉnh thân in",
  bandBottomDiameter: "đường kính đáy thân in",
  faceInsteadOfBand: (code: string) => `${code}: file là mặt phẳng, mẫu là thân ly`,
  bandInsteadOfFace: (code: string, product: "túi" | "hộp") =>
    `${code}: file là thân ly, mẫu là mặt ${product}`,
  otherFace: (code: string) => `${code}: phần in trong file không phải là mặt này của mẫu`,
  faceWidth: (code: string) => `${code} rộng`,
  faceHeight: (code: string) => `${code} cao`,
  faceDepth: (code: string) => `${code} sâu`,
  /** Nắp được nhỏ hơn hộp một chút, nên câu nói rõ khoảng cho phép thay vì một số duy nhất. */
  lidRange: (label: string, fileMm: number, fromMm: number, toMm: number) =>
    `${label}: file ${round2(fileMm)} mm, nắp của hộp này từ ${round2(fromMm)} đến ${round2(toMm)} mm`,
  lidOutside: (axis: string, offMm: number) =>
    `TOP chìa ra ngoài thân hộp ${round2(offMm)} mm theo trục ${axis}`,
  faceBaseY: (code: string) => `${code} đáy Y`,
  facePlane: (code: string) => `${code} vị trí mặt`,
  panelCentre: (code: string, axis: string) => `${code} tâm theo trục ${axis}`,
  faceOffCentre: (code: string, offMm: number, centreMm: number) =>
    `${code} lệch tâm theo chiều ngang ${round2(offMm)} mm (tâm file ${round2(centreMm)} mm, mẫu 0 mm)`,
} as const;

/** Tên vùng in và mẫu tạm dựng từ model. */
export const MODEL3D_TEMPLATE_LABELS = {
  cupBody: "Thân ly",
  faces: {
    FRONT: "Mặt trước",
    BACK: "Mặt sau",
    LEFT: "Hông trái",
    RIGHT: "Hông phải",
  },
  /** Hộp có sáu mặt; hai mặt bên gọi là "mặt", không phải "hông" như túi. */
  boxFaces: {
    TOP: "Mặt nắp",
    FRONT: "Mặt trước",
    BACK: "Mặt sau",
    LEFT: "Mặt trái",
    RIGHT: "Mặt phải",
    BOTTOM: "Mặt đáy",
  },
  templateName: "Model đang thử",
} as const;

/** Lỗi khi nạp file `.glb` (`Model3dError`). */
export const MODEL3D_LOAD_MESSAGES = {
  timeout: (reason: string) => `Nạp model 3D quá thời gian chờ 15 giây (${reason})`,
  timeoutDownload: "tải file",
  timeoutParse: "phân tích file",
  http: (status: number) => `Không tải được file .glb (HTTP ${status})`,
  network: (detail: string) => `Không tải được file .glb: ${detail}`,
  aborted: "Việc nạp model 3D đã bị huỷ",
  noScene: "File .glb không có cảnh nào",
  parse: (detail: string) => `Không nạp được file .glb: ${detail}`,
} as const;

/** Cách dựng file, ngắn đủ để đọc trước khi xuất từ Blender (quy ước file 3D, §7; chép từ storefront). */
export const MODEL3D_FILE_CHECKLIST: readonly string[] = [
  "Kích thước thật: 1 đơn vị trong Blender bằng 1 mét (ly cao 110 mm thì ghi 0,11).",
  "Khi xuất, trục Y hướng lên, đáy ở Y = 0, mặt trước nhìn về +Z.",
  "Túi và hộp đặt chính giữa gốc toạ độ; ly có tâm đáy ở gốc toạ độ.",
  "Phần in là object riêng, đặt tên đúng: print:BODY (ly), hoặc print:FRONT, print:BACK, print:LEFT, print:RIGHT (túi), không có đuôi .001. Hộp có đủ sáu mặt: thêm print:TOP (nắp) và print:BOTTOM (đáy).",
  "Hộp dựng lúc nắp đóng. Để mở được nắp, thêm một Empty tên lid ở bản lề (giữa mép trên phía sau) và cho print:TOP cùng các phần đi theo nắp làm con của nó.",
  // kltn-docs 01 §4.10 (2026-12-02): chất liệu đọc từ file, không nhập tay
  "Vật liệu (material) của phần in đặt tên stock:<mã chất liệu>, lấy mã ở trang Chất liệu in (vd stock:paper-white, stock:kraft-brown). Hệ thống giữ nguyên màu, độ trong của vật liệu này khi xem 3D.",
  "Không để bản sao thân ly nằm dưới phần in: nó sẽ lộ ra qua hình in.",
  "Khi xuất: tích Apply Modifiers; các mặt quay ra ngoài (Recalculate Outside).",
  "Không nén Draco, không animation, nặng tối đa 10 MB.",
];

/** Khi chọn file: không đọc được, quá lớn, quá chậm (chép từ storefront, hợp với `Model3dError.reason`). */
export const MODEL3D_READ_MESSAGES = {
  unreadable:
    "Không đọc được file này như một file .glb. Hãy xuất từ Blender bằng File > Export > glTF 2.0, chọn định dạng glTF Binary (.glb).",
  unreadableCauses:
    "Nguyên nhân thường gặp: không phải file .glb (hoặc file hỏng), file nén kiểu Draco, hoặc thiếu dữ liệu đi kèm.",
  notGlb: (name: string) =>
    `File "${name}" không có đuôi .glb. Chỉ nhận file glTF Binary (.glb), xuất từ Blender bằng File > Export > glTF 2.0.`,
  readFailed: "Không đọc được file từ máy của bạn. Hãy chọn lại file.",
  slowFile:
    "File nặng hoặc phức tạp quá nên đọc quá 15 giây. Hãy giảm số tam giác hoặc dung lượng rồi thử lại.",
  tooBigToRead: (bytes: number, maxBytes: number) =>
    `File nặng ${Math.round((bytes / 1024 / 1024) * 10) / 10} MB nên không được đọc (tối đa ${maxBytes / 1024 / 1024} MB). Quy ước chỉ cho phép file model tối đa 10 MB.`,
  axesNote:
    "Cách đọc: các thông báo dùng trục của file .glb (Y hướng lên, mặt trước về +Z). Trong Blender, trục Z hướng lên và mặt trước nhìn về −Y; khi xuất ra .glb, Blender đổi sang Y lên và mặt trước +Z.",
} as const;

/** Mức của một lỗi kiểm file, bằng chữ (không chỉ bằng màu). */
export const MODEL3D_ISSUE_LEVEL_LABELS = { error: "Lỗi", warning: "Cảnh báo" } as const;

/** Chữ ghi trên lưới đánh số vẽ lên phần in (chép từ `grid-texture.ts` của bộ xem thử ở storefront). */
export const MODEL3D_GRID_LABELS = {
  topEdge: "Mép trên của phần in",
  leftEdge: "Mép trái",
  leftEdgeSeam: "Mép trái / đường nối",
  /**
   * CF-03 (chốt 21/12): số ô của túi và hộp kèm tên mặt, để số thấy trên model chỉ có ở một khuôn; ly một vùng in giữ
   * số trơn.
   */
  cellPrefix: { BODY: "", FRONT: "T", BACK: "S", LEFT: "HT", RIGHT: "HP", TOP: "N", BOTTOM: "Đ" },
} as const;

/** Chữ của khung xem model 3D có lưới đánh số và của khuôn phẳng đặt cạnh nó (cấu hình in, module 12). */
export const MODEL3D_VIEW_LABELS = {
  title: "Xem thử model với lưới đánh số",
  modelTitle: "Model 3D",
  expand: "Phóng to",
  collapse: "Thu nhỏ",
  intro:
    "Kiểm bằng mắt trước khi lưu: hình in có nằm đúng chỗ, đúng chiều, và đường nối của ly có ở mặt sau không. Số ở ô nào trên model thì tìm đúng số đó trên khuôn phẳng bên dưới.",
  noViewErrors: "Chưa hiện model 3D vì file còn lỗi: sửa trong Blender rồi chọn lại file.",
  noViewBag: "Chưa hiện model 3D vì chưa đủ mặt để dựng cả túi từ file này.",
  noViewBox: "Chưa hiện model 3D vì chưa đủ mặt để dựng cả hộp từ file này.",
  noViewDefaults:
    "Chưa vẽ được lưới với các giá trị lề hoặc đường nối hiện tại: kiểm tra lại mục Nâng cao.",
  loading: "Đang dựng model 3D…",
  /** Chế độ xem cấu hình đã lưu: model và khuôn dựng lại từ file `.glb` trong kho. */
  storedIntro:
    "Model và khuôn phẳng dựng từ file .glb đang lưu, với vùng in của cấu hình này. Số ở ô nào trên model thì tìm đúng số đó trên khuôn phẳng.",
  storedLoading: "Đang tải file .glb đã lưu…",
  storedFailed: "Không tải được file .glb đã lưu nên chưa hiện model 3D và khuôn phẳng.",
  storedNoView: "Cấu hình đang lưu chưa đủ vùng in để dựng model 3D và khuôn phẳng.",
  retry: "Thử lại",
  canvas: "Model 3D của file, có lưới đánh số trên từng phần in. Kéo để xoay, cuộn để phóng to.",
  noWebGlTitle: "Trình duyệt này không hiện được 3D.",
  noWebGlText:
    "Bạn vẫn xem được số đo, lỗi và khuôn phẳng bên dưới. Thử trình duyệt khác hoặc bật tăng tốc phần cứng.",
  stoppedTitle: "Model 3D đã dừng.",
  stoppedText:
    "Trình duyệt đã ngắt phần dựng hình 3D của trang. Bạn vẫn xem được số đo, lỗi và khuôn phẳng bên dưới. Để dựng lại, hãy chọn lại file hoặc tải lại trang.",
  failureTitle: (name: string) => `Không dựng được lưới cho ${name}.`,
  failureText:
    "Hình học của phần in này trong file không dùng được để vẽ lưới (thiếu toạ độ điểm, hoặc không khớp loại sản phẩm). Phần đó hiện nguyên như trong file, chưa có lưới. Kiểm tra lại phần in này trong Blender rồi chọn lại file.",
  turnGroup: "Xoay model tới từng phần in",
  /** Bật / tắt lưới đánh số trên model: tắt thì thấy phần in đúng chất liệu (màu, độ bóng) của file. */
  gridToggle: "Lưới đánh số",
  gridToggleHint: { on: "Ẩn lưới để xem chất liệu của file", off: "Hiện lưới đánh số" },
  /** Hộp có object `lid`: mở / đóng nắp để xem lòng hộp, như khách sẽ thấy. */
  lidOpen: "Mở nắp",
  lidClose: "Đóng nắp",
  turn: {
    "BODY-front": "Xoay tới mặt trước ly",
    "BODY-back": "Xoay tới mặt sau ly (đường nối)",
    FRONT: "Xoay tới mặt trước",
    BACK: "Xoay tới mặt sau",
    LEFT: "Xoay tới hông trái",
    RIGHT: "Xoay tới hông phải",
    TOP: "Xoay tới mặt nắp",
    BOTTOM: "Xoay tới mặt đáy",
    "BOX-LEFT": "Xoay tới mặt trái",
    "BOX-RIGHT": "Xoay tới mặt phải",
  },
  sheetsTitle: "Khuôn phẳng của từng phần in",
  sheetLabel: (name: string) => `Khuôn phẳng của ${name}, có lưới đánh số`,
  sheetCaption: (name: string, size: string) => `${name}: phần in ${size}`,
  /**
   * CF-01 (chốt 21/12): thân ly côn trải phẳng là hình quạt; "rộng × cao" của nó là khung bao quạt (khổ trang file in),
   * cao hơn dải in vì độ võng của cung. Ghi rõ nghĩa, kèm số thật của dải in trên ly.
   */
  taperedSize: (box: string, height: string, top: string, bottom: string) =>
    `khổ khuôn (khung bao hình quạt) ${box} · dải in cao ${height} · chu vi trên ${top} / dưới ${bottom}`,
  taperedCaption: (name: string, detail: string) => `${name}: ${detail}`,
  /** Thanh xem khuôn (CF-03): bố cục, phóng to / thu nhỏ, vừa khung. */
  sheetLayoutGroup: "Bố cục khuôn",
  sheetLayout: { grid: "Lưới 2×2", row: "1 hàng" },
  sheetLayoutHint: {
    grid: "Thấy cả 4 mặt cùng lúc",
    row: "Xếp theo thứ tự trải phẳng của túi: Trước, Hông phải, Sau, Hông trái",
  },
  /** Hộp sáu mặt: lưới ba cột, mỗi cột là một cặp mặt đối nhau. */
  boxSheetLayout: { grid: "Lưới 3×2", row: "1 hàng" },
  boxSheetLayoutHint: {
    grid: "Thấy cả 6 mặt cùng lúc",
    row: "Xếp theo thứ tự trải phẳng của hộp: Sau, Nắp, Trước, Đáy, rồi Trái, Phải",
  },
  sheetZoomIn: "Phóng to khuôn",
  sheetZoomOut: "Thu nhỏ khuôn",
  sheetFit: "Vừa khung",
  sheetZoomLevel: (percent: number) => `${percent}%`,
  sheetScrollHint: "Cuộn ngang (lăn chuột hoặc kéo thanh cuộn) để xem các mặt còn lại.",
  legendTitle: "Cách đọc lưới",
  legend: {
    lines: "Đường mỏng cách nhau 10 mm, đường đậm cách nhau 50 mm; mỗi ô 50 mm có một số.",
    bag: "Trên túi, số ô kèm tên mặt: T (mặt trước), S (mặt sau), HT (hông trái), HP (hông phải). Ví dụ T3 là ô số 3 của mặt trước. Mọi mặt vẽ cùng một tỉ lệ nên hông rộng bằng nửa mặt túi.",
    box: "Trên hộp, số ô kèm tên mặt: N (mặt nắp), T (mặt trước), S (mặt sau), HT (mặt trái), HP (mặt phải), Đ (mặt đáy). Ví dụ N3 là ô số 3 của mặt nắp. Mọi mặt vẽ cùng một tỉ lệ.",
    cup: "Trên ly hình nón, chiều dọc thân luôn đúng 50 mm mỗi ô, còn chiều ngang chỉ đúng 50 mm ở giữa thân và giãn rộng dần về phía miệng ly.",
    margins:
      "Đường xám: thân sản phẩm. Đường đỏ: vùng in, nơi hình của khách được đặt. Lề tràn, đường bế, mép dán do xưởng in tự dựng.",
  },
} as const;

/** Khi so file với khuôn tính từ chính nó (mất đối chiếu ở storefront; chép từ storefront `model-check-messages.ts`). */
export const MODEL3D_MISMATCH_MESSAGES = {
  hint: {
    cup: "Ly phải đứng thẳng quanh trục Y, tâm đáy đặt ở gốc toạ độ, đáy ở Y = 0.",
    bag: "Túi phải đặt chính giữa gốc toạ độ: mặt trước ở +½ độ sâu hông theo trục Z, mặt sau ở −½, hai hông ở ±½ chiều rộng theo trục X, đáy ở Y = 0. Mỗi mặt cũng phải nằm giữa theo chiều ngang, không lệch sang một bên.",
    box: "Hộp phải đóng nắp và đặt chính giữa gốc toạ độ: mặt trước ở +½ chiều sâu theo trục Z, mặt sau ở −½, hai mặt bên ở ±½ chiều rộng theo trục X, đáy ở Y = 0, nắp ở mép trên của bốn vách.",
  },
  mismatch: (difference: string, hint: string) =>
    `Một số đo của phần in lệch quá 1 mm so với khuôn tính từ chính file (${difference}). ${hint}`,
  missingFaces: (names: readonly string[]) =>
    `Túi cần đủ bốn mặt in (print:FRONT, print:BACK, print:LEFT, print:RIGHT) nhưng file thiếu ${names.join(", ")}. Thêm các object này, đặt tên đúng, rồi xuất lại.`,
  missingBoxFaces: (names: readonly string[]) =>
    `Hộp cần đủ sáu mặt in (print:TOP, print:FRONT, print:BACK, print:LEFT, print:RIGHT, print:BOTTOM) nhưng file thiếu ${names.join(", ")}. Thêm các object này, đặt tên đúng, rồi xuất lại.`,
} as const;
