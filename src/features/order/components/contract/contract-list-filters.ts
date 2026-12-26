import { debounce, parseAsArrayOf, parseAsBoolean, parseAsString, useQueryStates } from "nuqs";

import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";

import { usePagedList } from "@/hooks/use-paged-list";
import { addDays, todayIso } from "@/lib/date-range";

import { useResponsibleToMeFilter } from "@/components/backoffice/work-profiles";

import { contractTabOf } from "./contract-list-tabs";

const NO_SORT = new Set<string>();
/** "Sắp hết hạn ký": the deadline falls within this many days. */
const SOON_DAYS = 7;

/**
 * Bộ lọc danh sách hợp đồng trên URL, tên và giá trị trùng tham số BE `GET /sales-contracts` (ô "Việc của bạn" mở màn này
 * bằng đúng các tham số nó đếm, vd `?status=DRAFT&termsReview=REJECTED&responsibleToMe=true`). `responsibleToMe` (Q-2,
 * QUYET-DINH B4: khách đang phụ trách / lo thay hôm nay) chỉ bật khi người dùng bật hoặc URL nói (WF02: trang mở ra thấy tất cả, kể cả hồ sơ `sales`). `mine` giữ nghĩa cũ (người phụ trách lúc lập — BR-26).
 */
export function useContractListFilters() {
  const paged = usePagedList(CONTRACT_ESIGN_PATHS.storage, NO_SORT);
  // Trang mở ra thấy tất cả, kể cả hồ sơ Kinh doanh (WF02): "Khách tôi phụ trách" chỉ bật khi người dùng bật hoặc URL nói
  const responsible = useResponsibleToMeFilter({ defaultForSales: false });
  const [values, setValues] = useQueryStates({
    status: parseAsArrayOf(parseAsString).withDefault([]),
    q: parseAsString.withDefault(""),
    salesOwnerId: parseAsString.withDefault(""),
    mine: parseAsBoolean.withDefault(false),
    signByBefore: parseAsString.withDefault(""),
    termsReview: parseAsString.withDefault(""),
  });
  const set = (patch: Partial<typeof values>) => {
    void setValues(patch, { limitUrlUpdates: "q" in patch ? debounce(300) : undefined });
    paged.resetPage();
  };
  const hasListFilters = !!(
    values.status.length ||
    values.q ||
    values.salesOwnerId ||
    values.mine ||
    values.signByBefore ||
    values.termsReview
  );
  const today = todayIso();
  const tab = contractTabOf(values, today);
  return {
    values,
    set,
    paged,
    today,
    soonDate: addDays(today, SOON_DAYS),
    /** The queue the filters amount to; `null` for any other combination. */
    tab,
    /** Nothing narrows the list but the queue itself: an empty one then has nothing waiting. */
    onlyTab:
      tab !== null && !values.q && !values.salesOwnerId && !values.mine && !responsible.value,
    /** Đang lọc "Khách tôi phụ trách" (từ URL hoặc mặc định theo hồ sơ). */
    responsibleToMe: responsible.value === true,
    /** "Khách tôi phụ trách" lệch mặc định của hồ sơ. */
    responsibleToMeChanged: !responsible.isDefault,
    setResponsibleToMe: (next: boolean) => {
      responsible.set(next);
      paged.resetPage();
    },
    resetResponsibleToMe: () => {
      responsible.reset();
      paged.resetPage();
    },
    /** Chưa biết mặc định (quyền đang tải) và URL không nói → chưa gọi BE. */
    ready: responsible.value !== undefined,
    hasFilters: hasListFilters || !responsible.isDefault,
    /** Bộ lọc ngoài phạm vi khách (trạng thái, tìm kiếm, người phụ trách, hạn ký, duyệt điều khoản). */
    hasListFilters,
    reset: () => {
      void setValues({
        status: null,
        q: null,
        salesOwnerId: null,
        mine: null,
        signByBefore: null,
        termsReview: null,
      });
      // Về mặc định của hồ sơ, không vượt qua nó (Sale: bật lại "Khách tôi phụ trách")
      responsible.reset();
      paged.resetPage();
    },
    params: {
      page: paged.apiPage,
      size: paged.pageSize,
      status: values.status.length ? values.status : undefined,
      q: values.q || undefined,
      salesOwnerId: values.salesOwnerId || undefined,
      mine: values.mine || undefined,
      signByBefore: values.signByBefore || undefined,
      termsReview: values.termsReview || undefined,
      responsibleToMe: responsible.value || undefined,
    },
  };
}
