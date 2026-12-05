import { useEffect, useMemo, useState } from "react";
import { parseAsString, useQueryState } from "nuqs";

import { LOAD_ESTIMATE_PERMISSIONS, UI_LABELS } from "@/constants";
import { useCan } from "@/lib/auth";
import { useCurrentEstimates } from "@/features/load-planning/estimate-queries";
import { createPlanFormSchema } from "@/features/load-planning/input-schemas";
import {
  fillLineOptions,
  fillLinesToSend,
  orderIdsOf,
  totalsOf,
} from "@/features/load-planning/plan-selectors";
import { useActiveVehicleTypes, useConsolidationAllowed } from "@/features/load-planning/queries";
import {
  useCandidateWarehouses,
  useWarehouseCandidates,
} from "@/features/load-planning/warehouse-candidates";

import { shipmentIdsToSend } from "./shipment-selection";
import { usePlanInputsState } from "./usePlanInputsState";
import { useStartLoadPlan } from "./useStartLoadPlan";
import { lockedWarehouseId } from "./warehouse-selection";

import type { CandidateShipment } from "@/features/load-planning/plan-types";

const L = UI_LABELS.loadPlan.createForm;
const NO_CANDIDATES: readonly CandidateShipment[] = [];

/** Lô chọn được duy nhất: chỉ khi có đúng một lô (ở mọi kho được xem) và còn kiện chưa kế hoạch khác giữ (R6: chỉ một lựa chọn hợp lệ → chọn sẵn). */
function onlySelectable(candidates: readonly CandidateShipment[]): string | null {
  const [only, ...rest] = candidates;
  return only && rest.length === 0 && only.packageCount - only.packagesInOtherPlans > 0
    ? only.shipmentId
    : null;
}

/**
 * State của màn lập kế hoạch: đầu vào (lô giao nguyên shipment, loại xe, chế độ), ghi chú, kiểm tra zod trước khi gửi.
 * Kế hoạch chỉ lập từ lô giao của đơn khách (docs 09 §4.2 bước 1; BE `CreateLoadPlanRequest.sourceType` chỉ nhận ORDER). Lô đã chọn mà không còn trong danh sách ứng viên (người khác vừa lập kế hoạch với nó) bị bỏ khi gửi,
 * không gửi id mồ côi.
 *
 * Không có bước chọn kho trước (owner 05/12): màn liệt kê lô chờ xuất của MỌI kho người dùng được làm việc, mỗi lô biết kho của
 * nó. Chọn lô đầu tiên khoá kho (kho xuất = kho của lô đã chọn), lô kho khác bị chặn; bỏ chọn hết thì mở khoá. Chỉ một kho có
 * lô thì kho đó tự là kho xuất. Lối vào `?warehouse=&shipment=` vẫn chọn sẵn lô vừa tạo.
 *
 * Điền sẵn (owner 26/11, UX-Q4 + R6), chỉ khi người dùng chưa tự chọn: chỉ có một lô → chọn lô đó; các đơn của lô đã
 * chọn đã có ước tính tải → chọn sẵn loại xe ước tính dùng (ước tính chỉ để tham khảo, docs 09 BR-20: người dùng đổi
 * được). Chưa có ước tính thì không chọn sẵn loại xe nào — ô chọn chỉ xếp loại vừa tải lên đầu.
 */
export function useCreatePlanForm() {
  // Lối vào từ trạm kiểm thùng / chi tiết đơn: `?warehouse=&shipment=` điền sẵn lô giao vừa tạo (WF-04 #8); kho của nó luôn
  // được tìm lô, rồi khoá theo lô chọn sẵn
  const [linkedWarehouse] = useQueryState("warehouse", parseAsString);
  const [linkedShipment] = useQueryState("shipment", parseAsString);
  const [note, setNote] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const inputs = usePlanInputsState();
  const { warehouses, isPending: warehousesPending } = useCandidateWarehouses(linkedWarehouse);
  const found = useWarehouseCandidates(warehouses, !warehousesPending);
  const candidates = { ...found, isPending: warehousesPending || found.isPending };
  const types = useActiveVehicleTypes();
  const starter = useStartLoadPlan();
  const canEstimate = useCan(LOAD_ESTIMATE_PERMISSIONS.read);
  // VC-13: kế hoạch lập mới chụp công tắc hiện tại — tắt thì chỉ một khách tới một địa chỉ
  const consolidationAllowed = useConsolidationAllowed();

  const candidateList = candidates.data ?? NO_CANDIDATES;
  // Kho xuất = kho của lô đã chọn; chưa chọn lô mà chỉ một kho có lô chờ xuất thì kho đó
  const lockedId = lockedWarehouseId(candidateList, candidates.warehouseOf, inputs.shipments);
  const withCandidates = new Set(candidates.warehouseOf.values());
  const onlyWarehouse = withCandidates.size === 1 ? ([...withCandidates][0] ?? null) : null;
  const warehouseId = lockedId ?? onlyWarehouse ?? "";
  const labelOf = (id: string) =>
    warehouses.find((warehouse) => warehouse.warehouseId === id)?.label ??
    UI_LABELS.loadPlan.detail.unknownWarehouse;
  const totals = totalsOf(candidateList, inputs.shipments);
  const orderIds = orderIdsOf(candidateList, inputs.shipments);
  const estimates = useCurrentEstimates(orderIds, canEstimate && orderIds.length > 0);
  // `estimates` là mảng mới mỗi lần render: lấy khoá chuỗi để các effect dưới đây chỉ chạy khi mã loại xe đổi
  const codeKey = estimates
    .flatMap((estimate) => estimate.vehicles.map((vehicle) => vehicle.code))
    .sort()
    .join("|");
  const estimatedCodes = useMemo(() => new Set(codeKey ? codeKey.split("|") : []), [codeKey]);

  const { shipmentsTouched, vehicleTypesTouched, presetShipments, presetVehicleTypes } = inputs;
  // Lô nêu trong URL chỉ chọn sẵn khi còn là ứng viên của kho (chưa nằm trong kế hoạch khác); không thì bỏ qua
  const linkedCandidate = candidateList.find(
    (candidate) =>
      candidate.shipmentId === linkedShipment &&
      candidate.packageCount - candidate.packagesInOtherPlans > 0,
  )?.shipmentId;
  // "Chỉ có một lô" chỉ biết khi mọi kho đã trả lời (kho trả lời trước không được chiếm lô khi kho kia còn lô)
  const onlyShipment =
    linkedCandidate ?? (candidates.isPending ? null : onlySelectable(candidateList));
  useEffect(() => {
    if (!shipmentsTouched && onlyShipment) presetShipments([onlyShipment]);
  }, [onlyShipment, shipmentsTouched, presetShipments]);

  const typeKey = (types.data ?? [])
    .filter((type) => estimatedCodes.has(type.code))
    .map((type) => type.vehicleTypeId)
    .join("|");
  useEffect(() => {
    if (!vehicleTypesTouched) presetVehicleTypes(typeKey ? typeKey.split("|") : []);
  }, [typeKey, vehicleTypesTouched, presetVehicleTypes]);

  // R7: việc còn thiếu nói ngay dưới nút (không đợi bấm rồi mới báo ở cuối biểu mẫu)
  const knownIds = new Set(candidateList.map((candidate) => candidate.shipmentId));
  const chosenShipments = [...inputs.shipments].filter((id) => knownIds.has(id)).length;
  const missing: string[] = [];
  if (chosenShipments === 0) missing.push(L.missingShipments);
  if (inputs.vehicleTypes.size === 0) missing.push(L.missingVehicleTypes);

  const submit = () => {
    const vehicleTypeIds = [...inputs.vehicleTypes];
    const rest = { warehouseId, vehicleTypeIds, selectionMode: inputs.mode, note };
    const known = new Set(candidates.data?.map((c) => c.shipmentId));
    const shipmentIds = shipmentIdsToSend([...inputs.shipments], known, rest);
    const fillOrderLineIds = fillLinesToSend(
      inputs.mode,
      inputs.fillLines,
      fillLineOptions(candidates.data ?? [], new Set(shipmentIds)),
    );
    const parsed = createPlanFormSchema.safeParse({ ...rest, shipmentIds, fillOrderLineIds });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? null);
      return;
    }
    setFieldError(null);
    void starter.start(parsed.data);
  };

  return {
    /** Kho xuất của kế hoạch (rỗng = chưa xác định: chưa chọn lô và có lô ở nhiều kho). */
    warehouse: warehouseId
      ? { warehouseId, label: labelOf(warehouseId), locked: lockedId !== null }
      : null,
    /** Kho của từng lô + kho đã khoá, để bảng lô hiện cột kho và chặn lô kho khác. */
    shipmentWarehouses: { of: candidates.warehouseOf, lockedId, label: labelOf },
    note,
    setNote,
    inputs,
    candidates,
    types,
    /** Tải của các lô đang chọn — để xếp loại xe vừa tải lên đầu. */
    load: { weightKg: totals.weightKg, volumeMm3: totals.volumeMm3 },
    /** Mã loại xe mà ước tính của các đơn đã chọn dùng (rỗng khi chưa có ước tính). */
    estimatedCodes,
    /** Công tắc ghép đơn hiện tại (VC-13); `null` = chưa biết. */
    consolidationAllowed,
    /** Việc còn thiếu trước khi tạo được kế hoạch (rỗng = tạo được). */
    missing,
    submit,
    fieldError,
    serverError: starter.error,
    pending: starter.pending,
  };
}
