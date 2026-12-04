"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";
import { Plus } from "lucide-react";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";

import {
  CHAT_INBOX_SCOPE_LABELS,
  CHAT_PERMISSIONS,
  CHAT_SEARCH_MAX,
  CHAT_SEARCH_MIN,
  CHAT_STATUS_LABELS,
} from "@/constants";
import { CHAT_LIST_LABELS } from "@/constants/labels-chat-workspace";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAuthStore, useCan } from "@/lib/auth";
import { CustomerName } from "@/components/backoffice/CustomerName";
import { FilterChip } from "@/components/backoffice/FilterSelect";
import { SearchBar } from "@/components/shared/SearchBar";
import { Button } from "@/components/ui/button";

import { useInboxCounts } from "../../queries-workspace";
import { OpenConversationDialog } from "../OpenConversationDialog";
import { SearchResults } from "../SearchResults";

import { CHAT_SEARCH_SLOT, useListShortcut } from "./list-shortcuts";
import { ListBody } from "./ListBody";
import { QuickFilters } from "./QuickFilters";
import { ScopeTabs } from "./ScopeTabs";
import { useWorkspaceFilters } from "./useWorkspaceFilters";

/** Search in messages (S21): typing → 300 ms → URL `q`; under 2 characters nothing is asked (BE 400). */
function useInboxSearch() {
  const [q, setQ] = useQueryState("q", parseAsString.withDefault(""));
  const [page, setPage] = useQueryState("qpage", parseAsInteger.withDefault(1));
  const [draft, setDraft] = useState(q);
  const debounced = useDebouncedValue(draft, 300).trim();
  useEffect(() => {
    if (debounced !== q) void Promise.all([setQ(debounced || null), setPage(1)]);
  }, [debounced, q, setQ, setPage]);
  const clear = () => {
    setDraft("");
    void Promise.all([setQ(null), setPage(1)]);
  };
  return { q, draft, setDraft, page, setPage, clear, active: q.length >= CHAT_SEARCH_MIN };
}

/**
 * The list pane (§4.2 `ListPane`, the mockup's `.list`): "Hộp thư" + "Nhắn khách", search (`/` focuses it), up to three
 * tabs with counts, three quick filters, chips for what a link asked (customer, status, a scope with no tab), then one
 * row per customer. Its own landmark; the page's `h1` is screen-reader only.
 */
export function ListPane({
  selectedId,
  className,
}: {
  selectedId: string | null;
  className?: string;
}) {
  const canRead = useCan(CHAT_PERMISSIONS.read);
  const canCreate = useCan(CHAT_PERMISSIONS.create);
  const meId = useAuthStore((state) => state.user?.userId ?? null);
  const filters = useWorkspaceFilters();
  const counts = useInboxCounts(canRead);
  const search = useInboxSearch();
  const [opening, setOpening] = useState(false);
  useListShortcut();
  return (
    <section
      aria-label={CHAT_LIST_LABELS.listRegion}
      className={cn("border-border-default min-h-0 flex-col border-r", className)}
    >
      <h1 className="sr-only">{CHAT_LIST_LABELS.pageTitle}</h1>
      <div className="space-y-3.5 px-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-ink-primary text-lg font-semibold tracking-tight">
            {CHAT_LIST_LABELS.heading}
          </h2>
          {canCreate && (
            <Button
              size="sm"
              className="h-8 rounded-[var(--r-md)] px-3"
              onClick={() => setOpening(true)}
            >
              <Plus aria-hidden className="size-3.5" /> {CHAT_LIST_LABELS.newConversation}
            </Button>
          )}
        </div>
        <div {...{ [CHAT_SEARCH_SLOT]: "" }}>
          <SearchBar
            aria-label={CHAT_LIST_LABELS.searchAria}
            placeholder={CHAT_LIST_LABELS.search}
            value={search.draft}
            onChange={(value) => search.setDraft(value.slice(0, CHAT_SEARCH_MAX))}
            className="min-w-0"
          />
        </div>
        {!search.active && (
          <ScopeTabs
            tabs={filters.tabs}
            value={filters.scope}
            counts={counts.data}
            onChange={filters.setScope}
          />
        )}
      </div>
      {!search.active && <QuickFilters filters={filters} />}
      {(filters.customerId || filters.status || filters.linkScope) && !search.active && (
        <div className="flex flex-wrap gap-1.5 px-4 pt-1">
          {filters.linkScope && (
            <FilterChip label={CHAT_LIST_LABELS.scopeChip} onClear={filters.clearLinkScope}>
              <span>{CHAT_INBOX_SCOPE_LABELS[filters.linkScope]}</span>
            </FilterChip>
          )}
          {filters.status && (
            <FilterChip label={CHAT_LIST_LABELS.statusChip} onClear={filters.clearStatus}>
              <span>{CHAT_STATUS_LABELS[filters.status]}</span>
            </FilterChip>
          )}
          {filters.customerId && (
            <FilterChip label={CHAT_LIST_LABELS.customerChip} onClear={filters.clearCustomer}>
              <CustomerName id={filters.customerId} link={false} />
            </FilterChip>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto pt-1">
        {search.active ? (
          <SearchResults
            q={search.q}
            page={search.page}
            onPage={(next) => void search.setPage(next)}
            onClear={search.clear}
          />
        ) : (
          <ListBody filters={filters} canRead={canRead} selectedId={selectedId} meId={meId} />
        )}
      </div>
      {canCreate && <OpenConversationDialog open={opening} onOpenChange={setOpening} />}
    </section>
  );
}
