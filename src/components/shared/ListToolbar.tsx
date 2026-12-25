"use client";

import { cn } from "cn";
import { Columns3, FileDown, Filter, ListFilter, Search, X } from "lucide-react";
import { LIST_TOOLBAR_LIMITS, UI_LABELS } from "@/constants";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { ListConfigSummary, type ListSummaryItem } from "./ListConfigSummary";

import type { ReactNode } from "react";

export type { ListSummaryItem };

const L = UI_LABELS.listToolbar;
/** Ô "Tìm…" trong danh sách chọn chỉ cần khi có nhiều mục (≤ 10 mục nhìn một lượt là thấy hết). */
const needsSearch = (count: number) => count > LIST_TOOLBAR_LIMITS.listSearchMin;

export interface ListOption<T extends string> {
  label: string;
  value: T;
}

export interface ListToolbarProps<
  Status extends string,
  Field extends string,
  Column extends string,
> {
  /**
   * Tìm kiếm chính. Bỏ cả ba khi BE không có tham số tìm cho danh sách phân trang phía server (lọc FE chỉ thấy trang
   * đang tải — gây hiểu sai): toolbar khi đó chỉ còn công cụ lọc / cột / hành động.
   */
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  statusOptions?: ListOption<Status>[];
  selectedStatuses?: Status[];
  onToggleStatus?: (status: Status) => void;
  onClearStatuses?: () => void;
  hasStatusFilter?: boolean;
  fieldOptions?: ListOption<Field>[];
  selectedFields?: Field[];
  defaultFields?: Field[];
  onToggleField?: (field: Field) => void;
  onResetFields?: () => void;
  onSelectAllFields?: () => void;
  hasFieldConfig?: boolean;
  columnOptions?: ListOption<Column>[];
  selectedColumns?: Column[];
  defaultColumns?: Column[];
  lockedColumns?: Column[];
  visibleColumnCount?: number;
  onToggleColumn?: (column: Column) => void;
  onResetColumns?: () => void;
  hasColumnConfig?: boolean;
  selectedCount?: number;
  bulkDeleteLabel?: string;
  onBulkDelete?: () => void;
  exportLabel?: string;
  /** Không truyền → ẩn nút xuất (vd người dùng thiếu quyền xuất dữ liệu). */
  onExport?: () => void;
  summaryItems: ListSummaryItem[];
  /**
   * Một dòng chữ nhỏ dưới toolbar, LUÔN hiện — thông tin chỉ để đọc về danh sách (vd "Phạm vi: task được gán cho bạn").
   * Không đặt vào thanh `Cấu hình`: thanh đó chỉ hiện khi có bộ lọc đang bật.
   */
  note?: ReactNode;
  /**
   * Cột Trạng thái của bảng đã có bộ lọc ngay trên header (`ColumnHeaderFilter`) → không hiện thêm nút chọn nhanh
   * trạng thái (trùng chức năng); giữ biểu tượng phễu + khung chọn như trước.
   */
  statusInHeader?: boolean;
  /** Hàng facet nghiệp vụ dưới toolbar (kho, vị trí, loại…) — chỉ trang có bộ lọc thêm. */
  facets?: ReactNode;
  /**
   * Bộ lọc nghiệp vụ đặt TRONG nút lọc (cùng hàng với ô tìm), thay cho hàng `facets`: nút lọc khi đó mở một bảng
   * "Bộ lọc" gồm các cột `ListFilterColumn` này rồi tới cột trạng thái, nằm ngang cạnh nhau. Truyền một fragment
   * gồm các `ListFilterColumn`.
   */
  filterPanel?: ReactNode;
  /** Có ô nào trong `filterPanel` đang lọc — tô nút lọc như khi đang lọc trạng thái. */
  hasPanelFilter?: boolean;
  /** Xoá các lọc của `filterPanel` — nút "Xoá lọc" của bảng gọi kèm `onClearStatuses`. */
  onClearPanelFilters?: () => void;
  /** Công cụ riêng của trang (vd mở / thu gọn cây) — đặt sau các icon công cụ, dùng `ToolbarIconButton`. */
  tools?: ReactNode;
  /**
   * Nút hành động của trang (vd Tạo mới, Hiện thống kê) — góc phải, sau nút xuất. Dùng
   * `TOOLBAR_ACTION_CLASS` để cùng cỡ với nút xuất.
   */
  actions?: ReactNode;
  onResetAll: () => void;
  resetDisabled?: boolean;
  /**
   * Chỗ đặt nút lọc / ẩn hiện cột: dưới thanh "Cấu hình" (mặc định, kiểu Vercel — hàng tìm kiếm chỉ còn ô tìm và
   * nút xuất) hoặc trên hàng tìm kiếm.
   */
  controlsIn?: "toolbar" | "summary";
}

/** Cỡ nút hành động trên toolbar — cao/bo góc theo biến CSS `--action-*` (`.surface-soft` đổi). */
export const TOOLBAR_ACTION_CLASS =
  "h-(--action-h) gap-1.5 rounded-(--action-radius) px-(--action-px) text-[0.8125rem] shadow-(--control-shadow)";

/** Màu nút hành động chính trên toolbar (Tạo mới) — đi kèm `TOOLBAR_ACTION_CLASS`. */
export const TOOLBAR_PRIMARY_CLASS =
  "bg-brand text-ink-inverse hover:bg-brand-hover hover:text-ink-inverse";

/** Nút icon công cụ của toolbar (cùng dáng nút Lọc / Ẩn hiện cột) — nhãn nằm ở tooltip. */
export function ToolbarIconButton({
  label,
  icon,
  onClick,
  disabled,
}: {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className="border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted hover:text-ink-primary size-(--control-size) rounded-(--control-radius) shadow-(--control-shadow) focus-visible:ring-0"
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Một cột của bảng "Bộ lọc" (`ListToolbar.filterPanel`): tiêu đề, ô tìm và danh sách tick, cùng dáng với cột trạng
 * thái. Các cột nằm ngang cạnh nhau, cách nhau bằng đường kẻ và khoảng đệm.
 */
export function ListFilterColumn<T extends string>({
  title,
  searchPlaceholder,
  emptyText,
  options,
  isChecked,
  onSelect,
}: {
  title: string;
  searchPlaceholder: string;
  emptyText: string;
  options: readonly ListOption<T>[];
  isChecked: (value: T) => boolean;
  onSelect: (value: T) => void;
}) {
  return (
    <section aria-label={title} className="min-w-0 px-3 py-2.5">
      <p className="text-ink-primary px-2 pb-1 text-sm font-semibold">{title}</p>
      <Command className="group/list h-auto rounded-none! bg-transparent">
        {/* Ít lựa chọn nhìn một lượt là thấy hết — chỉ có ô tìm khi > 10 mục (data-table-mode-a §2) */}
        {needsSearch(options.length) && <CommandInput placeholder={searchPlaceholder} />}
        {/* Eight and a half rows: the half row tells there is more below */}
        <CommandList className="max-h-68">
          <CommandEmpty>{emptyText}</CommandEmpty>
          <CommandGroup>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={option.label}
                onSelect={() => onSelect(option.value)}
                className={cn(
                  commandItemClassName(),
                  "gap-2.5 text-sm",
                  isChecked(option.value) && "text-ink-primary font-medium",
                )}
              >
                <Checkbox checked={isChecked(option.value)} />
                <span className="min-w-0">{option.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </section>
  );
}

/** Một cột của bảng "Bộ lọc" chứa ô nhập hoặc công tắc (ngày, mã, "chỉ quá hạn"…), cùng dáng `ListFilterColumn`. */
export function ListFilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="min-w-0 px-5 py-2.5">
      <p className="text-ink-primary pb-2 text-sm font-semibold">{title}</p>
      <div className="flex flex-col items-start gap-3">{children}</div>
    </section>
  );
}

/** Nút lọc / ẩn hiện cột ở thanh "Cấu hình": bo tròn như các viên cấu hình, có chữ, icon giữ màu riêng. */
const PILL_CLASS =
  "text-ink-primary h-8 w-auto gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium";

/**
 * Công tắc bật / tắt một bộ lọc có hai trạng thái (vd "Chỉ cảnh báo") hiện sẵn trên thanh — một lần bấm, không phải mở
 * danh sách. `role="switch"`, bật thì viền + nền tông info như các công cụ lọc khác.
 */
export function ToolbarSwitch({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "border-border-default bg-bg-surface text-ink-secondary hover:bg-bg-muted hover:text-ink-primary focus-visible:ring-brand/30 inline-flex h-(--control-size) items-center gap-2 rounded-(--control-radius) border px-3 text-[0.8125rem] whitespace-nowrap shadow-(--control-shadow) outline-none focus-visible:ring-2",
        // Trên thanh cấu hình kiểu Vercel (`controlsIn="summary"`): cùng cỡ / bo tròn / chữ với nút "Bộ lọc", "Ẩn hiện cột"
        "group-data-[pill]/tools:h-8 group-data-[pill]/tools:rounded-full group-data-[pill]/tools:font-medium",
        !checked && "group-data-[pill]/tools:text-ink-primary",
        checked &&
          "border-info bg-info/10 text-accent-text hover:bg-info/10 hover:text-accent-text",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative h-4 w-7 shrink-0 rounded-full transition-colors",
          checked ? "bg-info" : "bg-border-strong",
        )}
      >
        <span
          className={cn(
            "bg-bg-surface absolute top-0.5 left-0.5 size-3 rounded-full transition-transform",
            checked && "translate-x-3",
          )}
        />
      </span>
      {label}
    </button>
  );
}

/**
 * Hai đến bốn trạng thái → nút chọn nhanh hiện sẵn trên thanh (một lần bấm), thay cho biểu tượng phễu + khung có ô tìm.
 * Bấm nút đang chọn gọi `onToggle` như hộp tích — trang tự quyết "chọn một" hay "chọn nhiều". `pill`: nằm ở thanh "Cấu
 * hình" nên cao và bo tròn như nút "Ẩn hiện cột" bên cạnh.
 */
function StatusQuickPicks<Status extends string>({
  options,
  selected,
  onToggle,
  pill,
}: {
  options: ListOption<Status>[];
  selected: Status[];
  onToggle: (status: Status) => void;
  pill: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={L.status}
      className={cn(
        "border-border-default bg-bg-surface inline-flex items-center gap-0.5 border p-0.5 shadow-(--control-shadow)",
        pill ? "h-8 rounded-full" : "h-(--control-size) rounded-(--control-radius)",
      )}
    >
      {options.map((option) => {
        const on = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(option.value)}
            className={cn(
              "focus-visible:ring-brand/30 h-full px-3 text-[0.8125rem] whitespace-nowrap outline-none focus-visible:ring-2",
              pill ? "rounded-full" : "rounded-[calc(var(--control-radius)-2px)]",
              (pill || on) && "font-medium",
              on
                ? "bg-info/10 text-accent-text"
                : "text-ink-secondary hover:bg-bg-muted hover:text-ink-primary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** The option the arrow keys stand on shows only while the search field above is in use; the checkbox alone means "chosen". */
function commandItemClassName() {
  return "data-selected:bg-transparent data-selected:text-ink-primary group-has-[input:focus]/list:data-selected:bg-bg-muted/60 hover:bg-bg-muted/60 hover:text-ink-primary";
}

export function ListToolbar<Status extends string, Field extends string, Column extends string>({
  search,
  onSearchChange,
  searchPlaceholder,
  statusOptions,
  selectedStatuses = [],
  onToggleStatus,
  onClearStatuses,
  hasStatusFilter = false,
  fieldOptions,
  selectedFields = [],
  defaultFields = [],
  onToggleField,
  onResetFields,
  onSelectAllFields,
  hasFieldConfig = false,
  columnOptions,
  selectedColumns = [],
  defaultColumns = [],
  lockedColumns = [],
  visibleColumnCount,
  onToggleColumn,
  onResetColumns,
  hasColumnConfig = false,
  selectedCount = 0,
  bulkDeleteLabel = L.bulkDelete,
  onBulkDelete,
  exportLabel = L.export,
  onExport,
  summaryItems,
  note,
  statusInHeader = false,
  facets,
  filterPanel,
  hasPanelFilter = false,
  onClearPanelFilters,
  tools,
  actions,
  onResetAll,
  resetDisabled = false,
  controlsIn = "summary",
}: ListToolbarProps<Status, Field, Column>) {
  const canUseStatus = Boolean(statusOptions?.length && onToggleStatus);
  const canUseFields = Boolean(fieldOptions?.length && onToggleField);
  const canUseColumns = Boolean(columnOptions?.length && onToggleColumn);
  const hasPanel = filterPanel !== undefined && filterPanel !== null;
  // 2–4 trạng thái: nút chọn nhanh hiện sẵn; nhiều hơn mới là biểu tượng phễu + khung chọn. Trang có `filterPanel`
  // giữ bảng "Bộ lọc" (trạng thái là một cột của bảng); cột Trạng thái đã có lọc trên header (`statusInHeader`) cũng không dùng nút nhanh.
  const statusInline =
    canUseStatus &&
    !hasPanel &&
    !statusInHeader &&
    statusOptions!.length >= 2 &&
    statusOptions!.length <= LIST_TOOLBAR_LIMITS.statusInlineMax;
  const hasSearch = Boolean(onSearchChange && searchPlaceholder);
  const canBulkDelete = selectedCount > 0 && Boolean(onBulkDelete);
  // Hàng trên (ô tìm, nút xuất, hành động) chỉ vẽ khi có gì trong đó, để danh sách không có ô tìm vẫn bắt đầu ngay đầu trang
  const hasTopRow =
    hasSearch || controlsIn === "toolbar" || canBulkDelete || Boolean(onExport) || Boolean(actions);
  // Thanh "Cấu hình" không có nút nào thì chỉ hiện khi có thứ để đặt lại
  const hasControls = canUseStatus || hasPanel || canUseFields || canUseColumns || Boolean(tools);
  const filtering = hasStatusFilter || hasPanelFilter;

  // Nút lọc / chọn trường tìm / ẩn hiện cột / công cụ riêng của trang — nằm trên hàng tìm kiếm, hoặc
  // dưới thanh "Cấu hình" khi trang chọn `controlsIn="summary"`.
  // Ở thanh "Cấu hình": nút bo tròn như các viên cấu hình, có chữ, icon giữ màu riêng.
  const pill = controlsIn === "summary";
  const controls = (
    <>
      {statusInline && (
        <StatusQuickPicks
          options={statusOptions!}
          selected={selectedStatuses}
          onToggle={onToggleStatus!}
          pill={pill}
        />
      )}
      {((canUseStatus && !statusInline) || hasPanel) && (
        <Popover>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={L.filter}
                  className={cn(
                    "border-border-default bg-bg-surface text-ink-tertiary hover:bg-bg-muted hover:text-ink-primary size-(--control-size) rounded-(--control-radius) shadow-(--control-shadow) focus-visible:ring-0",
                    pill && PILL_CLASS,
                    filtering &&
                      "border-info bg-info/10 text-accent-text hover:bg-info/10 hover:text-accent-text",
                  )}
                >
                  <Filter className={cn("text-dot-info size-3.5", filtering && "text-current")} />
                  {pill && L.filter}
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>{L.filter}</TooltipContent>
          </Tooltip>
          {/*
            Bảng "Bộ lọc" rộng trên hàng tìm kiếm: canh giữa thanh công cụ, không bám vào nút lọc. Đặt SAU nút:
            mốc neo đăng ký sau cùng mới thắng mốc của nút. Ở thanh "Cấu hình" thì mở từ mép trái nút.
          */}
          {hasPanel && controlsIn === "toolbar" && (
            <PopoverAnchor asChild>
              <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0" />
            </PopoverAnchor>
          )}
          <PopoverContent
            align={controlsIn === "summary" ? "start" : hasPanel ? "center" : "end"}
            sideOffset={hasPanel ? 8 : undefined}
            className="w-fit max-w-[min(56rem,calc(100vw-2rem))] min-w-80 gap-0 p-0"
          >
            <div className="border-border-default flex items-center justify-between gap-3 border-b px-5 py-2.5">
              <PopoverTitle className="text-base font-semibold">{L.filter}</PopoverTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!filtering}
                onClick={() => {
                  onClearStatuses?.();
                  onClearPanelFilters?.();
                }}
              >
                {L.clearFilter}
              </Button>
            </div>
            <div className="divide-border-default grid auto-cols-fr grid-flow-col divide-x">
              {filterPanel}
              {canUseStatus && (
                <ListFilterColumn
                  title={L.statusColumn}
                  searchPlaceholder={L.statusSearch}
                  emptyText={L.statusNone}
                  options={statusOptions!}
                  isChecked={(value) => selectedStatuses.includes(value)}
                  onSelect={onToggleStatus!}
                />
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {canUseFields && (
        <Popover>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={L.searchBy}
                  className={cn(
                    "border-border-default bg-bg-surface text-ink-tertiary hover:bg-special/5 hover:text-special focus-visible:border-border-default data-[state=open]:border-border-default data-[state=open]:bg-bg-surface data-[state=open]:text-ink-tertiary size-(--control-size) rounded-(--control-radius) shadow-(--control-shadow) focus-visible:ring-0",
                    hasFieldConfig &&
                      "border-special bg-special/10 text-special hover:border-special hover:bg-special/10 hover:text-special data-[state=open]:border-special data-[state=open]:bg-special/10 data-[state=open]:text-special",
                  )}
                >
                  <ListFilter
                    className={cn("text-dot-special size-3.5", hasFieldConfig && "text-current")}
                  />
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>{L.searchBy}</TooltipContent>
          </Tooltip>
          <PopoverContent align="end" className="w-[25rem] p-0">
            <PopoverHeader className="border-border-default border-b p-3">
              <PopoverTitle>{L.searchBy}</PopoverTitle>
              <PopoverDescription>{L.searchByHint}</PopoverDescription>
            </PopoverHeader>
            <Command>
              {needsSearch(fieldOptions!.length) && <CommandInput placeholder={L.searchBySearch} />}
              <CommandList>
                <CommandEmpty>{L.searchByNone}</CommandEmpty>
                <CommandGroup>
                  {fieldOptions!.map((option) => (
                    <CommandItem
                      key={option.value}
                      value={option.label}
                      onSelect={() => onToggleField!(option.value)}
                      className={commandItemClassName()}
                    >
                      <Checkbox checked={selectedFields.includes(option.value)} />
                      <span>{option.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
            <div className="border-border-default flex justify-between gap-2 border-t p-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onResetFields}
                disabled={defaultFields.length === 0}
              >
                {L.searchByDefault}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onSelectAllFields}>
                {L.searchByAll}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {canUseColumns && (
        <Popover>
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={L.columns}
                  className={cn(
                    "border-border-default bg-bg-surface text-ink-tertiary hover:bg-bg-muted hover:text-ink-primary size-(--control-size) rounded-(--control-radius) shadow-(--control-shadow) focus-visible:ring-0",
                    pill && PILL_CLASS,
                    hasColumnConfig &&
                      "border-warning bg-warning/10 text-warning-ink hover:bg-warning/10 hover:text-warning-ink",
                  )}
                >
                  <Columns3
                    className={cn("text-dot-warning size-3.5", hasColumnConfig && "text-current")}
                  />
                  {pill && L.columns}
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent>{L.columns}</TooltipContent>
          </Tooltip>
          {/* Nút ở đầu thanh "Cấu hình" (bên trái) thì mở sang phải; trên hàng tìm kiếm (bên phải) thì mở sang trái */}
          <PopoverContent align={controlsIn === "summary" ? "start" : "end"} className="w-80 p-0">
            <PopoverHeader className="border-border-default border-b p-3">
              <PopoverTitle>{L.columns}</PopoverTitle>
              <PopoverDescription>{L.columnsHint}</PopoverDescription>
            </PopoverHeader>
            <Command>
              {needsSearch(columnOptions!.length) && <CommandInput placeholder={L.columnsSearch} />}
              <CommandList>
                <CommandEmpty>{L.columnsNone}</CommandEmpty>
                <CommandGroup>
                  {columnOptions!.map((option) => {
                    const locked = lockedColumns.includes(option.value);
                    const checked = selectedColumns.includes(option.value);
                    const disabled =
                      locked || (checked && (visibleColumnCount ?? selectedColumns.length) <= 1);
                    return (
                      <CommandItem
                        key={option.value}
                        value={option.label}
                        disabled={disabled}
                        onSelect={() => onToggleColumn!(option.value)}
                        className={commandItemClassName()}
                      >
                        <Checkbox checked={checked} disabled={disabled} />
                        <span>{option.label}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
            <div className="border-border-default flex justify-between gap-2 border-t p-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onResetColumns}
                disabled={defaultColumns.length === 0}
              >
                {L.columnsShowAll}
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
      {/* Thanh cấu hình kiểu Vercel: công cụ riêng (vd ToolbarSwitch) đổi sang dáng viên bo tròn như nút lọc / cột */}
      {tools && (
        <div className="group/tools contents" data-pill={pill || undefined}>
          {tools}
        </div>
      )}
    </>
  );

  return (
    <TooltipProvider>
      {hasTopRow && (
        <div className="relative mb-3 rounded-(--section-radius) border border-(--toolbar-frame-border) bg-(--toolbar-bg) px-(--toolbar-pad-x) py-(--toolbar-pad-y) shadow-(--toolbar-frame-shadow)">
          <div className="flex flex-wrap items-center gap-2">
            {onSearchChange && searchPlaceholder && (
              <div className="relative min-w-[280px] flex-1 lg:max-w-(--toolbar-search-max)">
                <Search className="text-accent pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
                <Input
                  value={search ?? ""}
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="border-border-default bg-bg-surface focus-visible:border-brand focus-visible:ring-brand/20 h-(--control-h) rounded-(--control-radius) pl-9 text-(length:--control-text) shadow-(--control-shadow)"
                />
              </div>
            )}

            {controlsIn === "toolbar" && <div className="flex items-center gap-2">{controls}</div>}

            {/* Rỗng (trang không có nút xuất / hành động) → ẩn, để `gap` của hàng không chừa 8px thừa ở mép phải */}
            <div className="ml-auto flex items-center gap-2 empty:hidden">
              {canBulkDelete && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onBulkDelete}
                  // Cùng cỡ nút "Xuất Excel" (TOOLBAR_ACTION_CLASS) bên cạnh
                  className={cn(
                    "border-danger/20 bg-danger/5 text-danger hover:bg-danger/10 hover:text-danger",
                    TOOLBAR_ACTION_CLASS,
                  )}
                >
                  <X className="size-3.5" />
                  {bulkDeleteLabel}
                </Button>
              )}
              {onExport && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onExport}
                  className={cn(
                    "border-border-default bg-bg-surface text-ink-primary hover:bg-bg-muted hover:text-ink-primary",
                    TOOLBAR_ACTION_CLASS,
                  )}
                >
                  <FileDown className="text-dot-positive size-3.5" />
                  {exportLabel}
                </Button>
              )}
              {actions}
            </div>
          </div>
        </div>
      )}

      {facets && (
        <div className="border-border-default bg-bg-subtle mb-3 flex flex-wrap items-center gap-3 rounded-(--section-radius) border px-3 py-2">
          {facets}
        </div>
      )}
      {note && <p className="text-ink-tertiary mb-3 text-xs">{note}</p>}
      {(hasControls || !resetDisabled) && (
        <ListConfigSummary
          items={summaryItems}
          onResetAll={onResetAll}
          resetDisabled={resetDisabled}
          controls={controlsIn === "summary" ? controls : undefined}
        />
      )}
    </TooltipProvider>
  );
}
