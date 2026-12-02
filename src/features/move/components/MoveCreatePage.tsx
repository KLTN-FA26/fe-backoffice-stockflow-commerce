"use client";

import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";

import { ADMIN_ROUTES, WORKSPACE_PATHS } from "@/constants";
import { MOVE_LABELS, MOVE_MESSAGES } from "@/constants/move";
import {
  INVENTORY_PERMISSIONS,
  STOCK_PACKAGE_PERMISSIONS,
  WAREHOUSE_LOCATION_PERMISSIONS,
} from "@/constants/permissions";

import { ApiError } from "@/lib/api/error";
import { useCan } from "@/lib/auth";
import { useWorkspaceWarehouse } from "@/lib/workspace";

import { FORM_BAR_ACTION_CLASS, FormBottomBar } from "@/components/backoffice/FormBottomBar";
import { Alert } from "@/components/shared/Alert";
import { DETAIL_CARD_CLASS } from "@/components/shared/DetailSection";
import { Button } from "@/components/ui/button";

import { useBinSuggestions, useDestinationCodes } from "../queries";
import { moveInWarehouseInput } from "../schemas";
import { cartonMarks, normalizeLocation } from "../selectors";
import { useCartonScan } from "../use-carton-scan";
import { useMoveSubmit } from "../use-move-submit";
import { CartonFinder } from "./CartonFinder";
import { CartonScanField } from "./CartonScanField";
import { DestinationPanel } from "./DestinationPanel";
import { MoveResult } from "./MoveResult";
import { MoveStep as Step } from "./MoveStep";
import { ScannedCartons } from "./ScannedCartons";

import type { MoveCreateInput, ScannedCarton } from "../types";
import type { DestinationMap } from "./destination-map";

const EMPTY_MOVE: MoveCreateInput = { lpns: [], toLocation: "" };
const CHANGED = { shouldDirty: true, shouldValidate: true } as const;
const lpnOf = (carton: ScannedCarton) => carton.lpn;

/**
 * Trang tạo lệnh chuyển nguyên thùng (docs 11 §4.1) — loại trang Form (`surface-soft surface-compact`). Cột trái: quét /
 * tìm thùng; cột phải: bản đồ kho 2D là chỗ chọn vị trí đích (bấm khu / kệ → bin), ô mã vị trí để quét thay. Chuyển xong
 * danh sách trống lại và ở lại trang kèm thẻ kết quả: NV kho thường chuyển nhiều lệnh liên tiếp.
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
  const form = useForm<MoveCreateInput>({
    resolver: zodResolver(moveInWarehouseInput(warehouse.prefix)),
    mode: "onChange",
    defaultValues: EMPTY_MOVE,
  });
  const toLocation = useWatch({ control: form.control, name: "toLocation" });
  const canLookup = useCan(STOCK_PACKAGE_PERMISSIONS.read);
  // Danh sách thùng là nguồn của `lpns`: mỗi lần thêm / bỏ ghi lại vào form (zod kiểm 1–500, bỏ trùng).
  const scan = useCartonScan({
    prefix: warehouse.prefix,
    canLookup,
    onChange: (cartons: ScannedCarton[]) => form.setValue("lpns", cartons.map(lpnOf), CHANGED),
  });
  const move = useMoveSubmit(form, () => {
    scan.clear();
    form.reset(EMPTY_MOVE);
  });
  const { here, alreadyAt, inList, flagged } = cartonMarks(
    scan.cartons,
    toLocation,
    move.failure?.lpn,
  );
  const destinations = useDestinationCodes(
    warehouse.id,
    useCan(WAREHOUSE_LOCATION_PERMISSIONS.read),
    here,
  );
  const suggestions = useBinSuggestions(scan.cartons.map(lpnOf));
  const value = normalizeLocation(toLocation);
  const pick = (code: string) => form.setValue("toLocation", code, CHANGED);
  const canSubmit = form.formState.isValid && alreadyAt.length === 0 && !scan.pending;
  return (
    <form
      noValidate
      className="space-y-4 pb-24"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit && !move.isPending) move.submit();
      }}
    >
      {move.result && <MoveResult cartons={move.result} />}
      {move.failure?.detail && <Alert tone="danger">{move.failure.detail}</Alert>}
      <fieldset
        disabled={move.isPending}
        className="m-0 grid min-w-0 grid-cols-1 items-start gap-[var(--card-pad)] border-0 p-0 xl:grid-cols-[400px_minmax(0,1fr)]"
      >
        {/* Bảng lệnh dính khi cuộn: luôn thấy thùng nào, đang ở đâu, chuyển tới đâu */}
        <div className="space-y-[var(--card-pad)] xl:sticky xl:top-0">
          <Step index={1} title={MOVE_LABELS.cartonsSection} count={scan.cartons.length}>
            <CartonScanField
              onScan={(lpn) => void scan.scan(lpn)}
              disabled={move.isPending}
              pending={scan.pending}
              feedback={scan.feedback}
            />
            <ScannedCartons
              cartons={scan.cartons}
              flagged={flagged}
              disabled={move.isPending}
              onRemove={scan.remove}
            />
            {canLookup && (
              <CartonFinder
                prefix={warehouse.prefix}
                added={inList}
                disabled={move.isPending}
                onAdd={scan.add}
              />
            )}
          </Step>
          <Step index={2} title={MOVE_LABELS.destinationSection}>
            <DestinationPanel
              form={form}
              destinations={destinations.codes}
              problem={alreadyAt.length ? MOVE_MESSAGES.alreadyThere(alreadyAt.join(", ")) : null}
              suggestions={{ ...suggestions, hasCartons: scan.cartons.length > 0 }}
              value={value}
              disabled={move.isPending}
              onPick={pick}
            />
          </Step>
        </div>
        <section aria-label={MOVE_LABELS.mapSection} className={DETAIL_CARD_CLASS}>
          {/* Docs 11 §4.1 bước 1–2: tô nơi thùng đang nằm + bin gợi ý (BE #412), bấm bản đồ để chọn đích */}
          {destinationMap?.({
            marked: here,
            suggested: suggestions.data?.suggestions.map((s) => s.locationCode) ?? [],
            pickable: new Set(destinations.codes),
            value,
            disabled: move.isPending,
            onPick: pick,
          })}
        </section>
      </fieldset>
      {move.error instanceof ApiError && move.error.traceId && (
        <p className="text-ink-tertiary text-xs">
          {MOVE_LABELS.trace}: {move.error.traceId}
        </p>
      )}
      <FormBottomBar note={MOVE_LABELS.submitNote(scan.cartons.length, here, value)}>
        <Button
          type="button"
          variant="outline"
          className={FORM_BAR_ACTION_CLASS.outline}
          onClick={() =>
            router.push(ADMIN_ROUTES.warehouseMap.page(warehouse.prefix, WORKSPACE_PATHS.moves))
          }
        >
          {MOVE_LABELS.cancel}
        </Button>
        <Button
          type="submit"
          className={FORM_BAR_ACTION_CLASS.primary}
          disabled={!canSubmit || move.isPending}
        >
          {move.isPending ? MOVE_LABELS.submitting : MOVE_LABELS.submit}
        </Button>
      </FormBottomBar>
    </form>
  );
}
