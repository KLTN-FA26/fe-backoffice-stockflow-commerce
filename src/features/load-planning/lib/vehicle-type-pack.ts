/**
 * "Các kiện này nằm gọn trong MỘT xe loại này" theo kích thước từng kiện — điều kiện ĐỦ (xếp thật được), không phải xếp
 * tối ưu: đúng thì chắc chắn có cách xếp, sai thì có thể vẫn xếp được bằng cách xen kẽ phức tạp hơn (BE mới là nơi quyết
 * định). Chỉ để sắp xếp / gợi ý hiển thị, nên chọn phía an toàn: không bao giờ báo "chở hết" khi kiện không vừa.
 *
 * Cách xếp dùng để kiểm: nhóm kiện giống hệt nhau (cùng D×R×C, cùng khả năng xoay); mỗi nhóm một "khoang" cắt ngang cả lòng
 * xe — trong khoang kiện xếp thành lưới (số cột theo rộng, số tầng theo cao, các hàng dọc theo dài); các khoang nối nhau dọc
 * theo chiều dài xe. Kiện không xoay được giữ nguyên hướng đặt (BR-10: dài dọc xe, rộng ngang xe, cao hướng lên); kiện xoay
 * được thử cả sáu hướng, lấy hướng cần khoang ngắn nhất. Cửa thùng (nếu khai) phải cho kiện lọt theo hướng đã chọn.
 */

export interface LoadParcel {
  lengthMm: number;
  widthMm: number;
  heightMm: number;
  /** Được xoay sáu hướng; sai = giữ hướng đặt. */
  rotatable: boolean;
}

export interface CargoSpace {
  innerLengthMm: number;
  innerWidthMm: number;
  innerHeightMm: number;
  /** Cửa thùng; vắng = không giới hạn (LP3-DOOR). */
  doorWidthMm?: number | null;
  doorHeightMm?: number | null;
}

type Orientation = readonly [alongLength: number, alongWidth: number, up: number];

const PERMUTATIONS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
] as const;

function orientationsOf(parcel: LoadParcel): Orientation[] {
  const dims = [parcel.lengthMm, parcel.widthMm, parcel.heightMm] as const;
  if (!parcel.rotatable) return [[dims[0], dims[1], dims[2]]];
  return PERMUTATIONS.map(([a, b, c]) => [dims[a], dims[b], dims[c]] as const);
}

const groupKeyOf = (p: LoadParcel) =>
  `${p.lengthMm}x${p.widthMm}x${p.heightMm}${p.rotatable ? "r" : "f"}`;

/** Chiều dài khoang ngắn nhất chứa `count` kiện giống nhau; `Infinity` nếu không hướng nào lọt lòng xe / cửa. */
function slabLength(parcel: LoadParcel, count: number, space: CargoSpace): number {
  let best = Infinity;
  for (const [along, across, up] of orientationsOf(parcel)) {
    if (along <= 0 || across <= 0 || up <= 0) continue;
    if (along > space.innerLengthMm || across > space.innerWidthMm || up > space.innerHeightMm)
      continue;
    if (space.doorWidthMm != null && across > space.doorWidthMm) continue;
    if (space.doorHeightMm != null && up > space.doorHeightMm) continue;
    const perRow = Math.floor(space.innerWidthMm / across) * Math.floor(space.innerHeightMm / up);
    best = Math.min(best, Math.ceil(count / perRow) * along);
  }
  return best;
}

/** Kiện có số đo đủ để kiểm (BE có thể trả 0 khi thiếu số đo): bỏ kiện thiếu thay vì báo vừa / không vừa vì dữ liệu thiếu. */
const measured = (p: LoadParcel) => p.lengthMm > 0 && p.widthMm > 0 && p.heightMm > 0;

/** Mọi kiện (đã đo) nằm gọn trong một xe theo cách xếp khoang nói ở đầu file. Không có kiện nào để kiểm → đúng. */
export function parcelsFitOneVehicle(parcels: readonly LoadParcel[], space: CargoSpace): boolean {
  const groups = new Map<string, { parcel: LoadParcel; count: number }>();
  for (const parcel of parcels.filter(measured)) {
    const key = groupKeyOf(parcel);
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { parcel, count: 1 });
  }
  let used = 0;
  for (const { parcel, count } of groups.values()) {
    used += slabLength(parcel, count, space);
    if (used > space.innerLengthMm) return false;
  }
  return true;
}

/** Kiện của các lô đang chọn (từ danh sách lô ứng viên) dưới dạng để kiểm vừa xe; lô BE cũ chưa trả kiện thì không góp kiện. */
export function selectedParcels(
  candidates: readonly { shipmentId: string; packages?: readonly LoadParcel[] | null }[],
  selected: ReadonlySet<string>,
): LoadParcel[] {
  return candidates
    .filter((candidate) => selected.has(candidate.shipmentId))
    .flatMap((candidate) =>
      (candidate.packages ?? []).map((p) => ({
        lengthMm: p.lengthMm,
        widthMm: p.widthMm,
        heightMm: p.heightMm,
        rotatable: p.rotatable,
      })),
    );
}
