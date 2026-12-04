"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants";
import { MOVE_LABELS } from "@/constants/move";
import {
  INVENTORY_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
} from "@/constants/permissions";

import { useCan } from "@/lib/auth";
import { useWorkspaceWarehouse } from "@/lib/workspace";

import { FORM_BAR_ACTION_CLASS } from "@/components/backoffice/FormBottomBar";
import { Alert } from "@/components/shared/Alert";
import { DETAIL_CARD_CLASS } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";

import { useDestinationCodes } from "../queries";
import { destinationProblem, moveGroups, normalizeLocation } from "../selectors";
import { useCartonScan } from "../use-carton-scan";
import { useMoveBatch } from "../use-move-batch";
import { MoveLinesTable } from "./MoveLinesTable";
import { MoveResult } from "./MoveResult";
import { LpnCell } from "./LpnCell";

import type { DestinationMap } from "./destination-map";

/**
 * Trang tạo lệnh chuyển nguyên thùng (docs 11 §4.1) — loại trang Form (`surface-soft surface-compact`). Một bảng lệnh,
 * mỗi thùng một dòng với vị trí đích riêng; dòng mới nhập tay LPN để thêm thùng, nút "+" mở lại dòng mới. Gửi = mỗi đích một lệnh BE. Thùng đã chuyển rời
 * bảng, thùng bị từ chối ở lại để sửa: NV kho thường chuyển nhiều lượt liên tiếp.
 * UI-only — Backend phải re-check (@RequiresPermission inventory-stock-items:UPDATE).
 */
export function MoveCreatePage({ destinationMap }: { destinationMap?: DestinationMap }) {
  const canMove = useCan(INVENTORY_PERMISSIONS.stockUpdate);
  return (
    <div className="surface-soft surface-compact">
      <h1 className="sr-only">{MOVE_LABELS.formTitle}</h1>
      {canMove ? (
        <MoveForm destinationMap={destinationMap} />
      ) : (
        <Alert tone="warning">{MOVE_LABELS.denied}</Alert>
      )}
    </div>
  );
}

function MoveForm({ destinationMap }: { destinationMap?: DestinationMap }) {
  const router = useRouter();
  const warehouse = useWorkspaceWarehouse();
  const canLookup = useCan(STOCK_PACKAGE_PERMISSIONS.read);
  const scan = useCartonScan({ prefix: warehouse.prefix, canLookup });
  const [to, setTo] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(null);
  // Dòng trống (ô LPN combobox) thêm bằng "+"; mở trang có sẵn một dòng. Chọn được thùng → dòng trống thành dòng thùng
  const [drafts, setDrafts] = useState<string[]>(() => [crypto.randomUUID()]);
  // Dòng trống vừa chọn LPN — kết quả tra (từ chối / trùng) hiện dưới ô của dòng đó
  const [picking, setPicking] = useState<string | null>(null);
  const addDraft = () => setDrafts((prev) => [...prev, crypto.randomUUID()]);
  const removeDraft = (id: string) => setDrafts((prev) => prev.filter((d) => d !== id));
  // Bảng luôn có ít nhất một dòng: hết thùng (vừa chuyển xong / bỏ hết) và không còn dòng trống → hiện một dòng trống
  const [spare] = useState(() => crypto.randomUUID());
  const shownDrafts = drafts.length === 0 && scan.cartons.length === 0 ? [spare] : drafts;
  const pickLpn = async (id: string, lpn: string) => {
    setPicking(id);
    if (await scan.scan(lpn)) removeDraft(id);
  };
  const batch = useMoveBatch((lpns) => {
    lpns.forEach(scan.remove);
    setTo((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([lpn]) => !lpns.includes(lpn))),
    );
  });
  const options = useDestinationCodes(
    warehouse.id,
    useCan(WAREHOUSE_LOCATION_PERMISSIONS.read),
    [],
  ).codes;
  // Dòng đang chọn đích (ô Chuyển tới vừa mở / dòng vừa bấm), không có thì dòng đầu chưa có đích — bản đồ
  // làm việc cho dòng này
  const target =
    scan.cartons.find((c) => c.lpn === active) ??
    scan.cartons.find((c) => normalizeLocation(to[c.lpn] ?? "") === "");
  // Lỗi BE chỉ còn gắn với dòng khi đích của dòng chưa đổi so với lúc gửi
  const rejected = Object.fromEntries(
    batch.failures.flatMap((f) =>
      f.lpns
        .filter((lpn) => normalizeLocation(to[lpn] ?? "") === f.toLocation)
        .map((lpn) => [lpn, f.detail]),
    ),
  );
  const groups = moveGroups(scan.cartons, to);
  const missing = scan.cartons.filter((c) => normalizeLocation(to[c.lpn] ?? "") === "").length;
  const invalid = scan.cartons.some((c) =>
    destinationProblem(c, to[c.lpn] ?? "", warehouse.prefix),
  );
  const canSubmit = scan.cartons.length > 0 && missing === 0 && !invalid && !scan.pending;
  const setDestination = (lpn: string, code: string) => setTo((prev) => ({ ...prev, [lpn]: code }));
  const applyToEmpty = (code: string) =>
    setTo((prev) => ({
      ...prev,
      ...Object.fromEntries(
        scan.cartons
          .filter((c) => normalizeLocation(prev[c.lpn] ?? "") === "")
          .map((c) => [c.lpn, code]),
      ),
    }));

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) void batch.submit(groups);
      }}
    >
      <MoveResult moved={batch.moved} failures={batch.failures} />
      <fieldset disabled={batch.pending} className="m-0 min-w-0 space-y-4 border-0 p-0">
        <MoveLinesTable
          cartons={scan.cartons}
          destinations={to}
          options={options}
          prefix={warehouse.prefix}
          active={target?.lpn ?? null}
          rejected={rejected}
          disabled={batch.pending}
          onOpen={setActive}
          onChange={setDestination}
          onApplyToEmpty={applyToEmpty}
          onRemove={scan.remove}
          drafts={shownDrafts}
          renderDraft={(id, row) => (
            <LpnCell
              row={row}
              pending={scan.pending && picking === id}
              disabled={batch.pending}
              feedback={picking === id ? scan.feedback : null}
              onPick={(lpn) => void pickLpn(id, lpn)}
            />
          )}
          onRemoveDraft={removeDraft}
          onAdd={addDraft}
          // Huỷ / Chuyển thùng trên đầu bảng (không còn thanh dưới đáy màn)
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                className={FORM_BAR_ACTION_CLASS.outline}
                onClick={() =>
                  router.push(
                    ADMIN_ROUTES.warehouseMap.page(warehouse.prefix, WORKSPACE_PATHS.moves),
                  )
                }
              >
                {MOVE_LABELS.cancel}
              </Button>
              <Button
                type="submit"
                className={FORM_BAR_ACTION_CLASS.primary}
                disabled={!canSubmit || batch.pending}
              >
                {batch.pending ? MOVE_LABELS.submitting : MOVE_LABELS.submit}
              </Button>
            </>
          }
        />
        {destinationMap && (
          <section aria-label={MOVE_LABELS.mapSection} className={`${DETAIL_CARD_CLASS} space-y-2`}>
            <p className="text-ink-secondary text-[0.8125rem]">
              {target ? MOVE_LABELS.mapTarget(target.lpn) : MOVE_LABELS.mapIdle}
            </p>
            {/* Docs 11 §4.1 bước 1–2: tô nơi thùng của dòng đang nằm, bấm bản đồ để chọn đích */}
            {destinationMap({
              marked: target?.locationCode ? [target.locationCode] : [],
              // Không gợi ý bin: chuyển nội bộ chỉ để ghi thùng từ chỗ nào sang chỗ nào (đối chiếu khi kiểm lại)
              suggested: [],
              pickable: new Set(
                options.filter((code) => code !== normalizeLocation(target?.locationCode ?? "")),
              ),
              value: normalizeLocation(target ? (to[target.lpn] ?? "") : ""),
              disabled: batch.pending || !target,
              onPick: (code) => {
                if (!target) return;
                setDestination(target.lpn, code);
                // Chọn xong → bản đồ sang dòng kế tiếp chưa có đích
                setActive(null);
              },
            })}
          </section>
        )}
      </fieldset>
    </form>
  );
}
