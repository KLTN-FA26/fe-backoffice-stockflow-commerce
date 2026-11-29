import { debounce, parseAsArrayOf, parseAsBoolean, parseAsString, useQueryStates } from "nuqs";

import { CONTRACT_ESIGN_PATHS } from "@/constants/contract-esign";

import { usePagedList } from "@/hooks/use-paged-list";
import { toLocalIsoDate } from "@/lib/format/date";

import { resolveResponsibleFilter, useSalesProfileDefault } from "../../responsible-filter";

const NO_SORT = new Set<string>();

/**
 * Bộ lọc danh sách hợp đồng trên URL, tên và giá trị trùng tham số BE `GET /sales-contracts` (ô "Việc của bạn" mở màn này
 * bằng đúng các tham số nó đếm, vd `?status=DRAFT&termsReview=REJECTED&responsibleToMe=true`). `responsibleToMe` (Q-2,
 * QUYET-DINH B4: khách đang phụ trách / lo thay hôm nay) mặc định bật cho hồ sơ công việc `sales` (§E5); có trên URL thì
 * thắng mặc định. `mine` giữ nghĩa cũ (người phụ trách lúc lập — BR-26).
 */
export function useContractListFilters() {
  const paged = usePagedList(CONTRACT_ESIGN_PATHS.storage, NO_SORT);
  const profileDefault = useSalesProfileDefault();
  const [values, setValues] = useQueryStates({
    status: parseAsArrayOf(parseAsString).withDefault([]),
    q: parseAsString.withDefault(""),
    salesOwnerId: parseAsString.withDefault(""),
    mine: parseAsBoolean.withDefault(false),
    signByBefore: parseAsString.withDefault(""),
    termsReview: parseAsString.withDefault(""),
    responsibleToMe: parseAsBoolean,
  });
  const responsible = resolveResponsibleFilter(values.responsibleToMe, profileDefault);
  const set = (patch: Partial<typeof values>) => {
    void setValues(patch, { limitUrlUpdates: "q" in patch ? debounce(300) : undefined });
    paged.resetPage();
  };
  const deadline = new Date();
  deadline.setDate(deadline.getDate() + 7);
  return {
    values,
    set,
    paged,
    soonDate: toLocalIsoDate(deadline.toISOString()),
    /** Đang lọc "Khách tôi phụ trách" (từ URL hoặc mặc định theo hồ sơ). */
    responsibleToMe: responsible.value,
    /** Chưa biết mặc định (quyền đang tải) và URL không nói → chưa gọi BE. */
    ready: responsible.ready,
    hasFilters: !!(
      values.status.length ||
      values.q ||
      values.salesOwnerId ||
      values.mine ||
      values.signByBefore ||
      values.termsReview ||
      responsible.value
    ),
    reset: () => {
      void setValues({
        status: null,
        q: null,
        salesOwnerId: null,
        mine: null,
        signByBefore: null,
        termsReview: null,
        responsibleToMe: responsible.cleared,
      });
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
