"use client";

import {
  DESIGN_LIBRARY_KIND_LABELS,
  DESIGN_LIBRARY_LABELS as L,
  DESIGN_LIBRARY_PERMISSIONS,
  DESIGN_LIBRARY_SAMPLE,
  DESIGN_LIBRARY_TABS,
  LIBRARY_SAMPLE_LABELS,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { libraryActions } from "@/features/design-library/lifecycle";

import { PageTabPanel, PageTabs } from "@/components/shared/PageTabs";

import { LibraryItemTab } from "./LibraryItemTab";
import { SampleTab } from "./samples/SampleTab";
import { TextFontsProvider } from "./text-fonts";
import { useLibraryTab } from "./useLibraryTab";

import type { TextFonts } from "@/features/design-library/text/fonts";

const TABS = DESIGN_LIBRARY_TABS.map((value) => ({
  value,
  label:
    value === DESIGN_LIBRARY_SAMPLE ? LIBRARY_SAMPLE_LABELS.tab : DESIGN_LIBRARY_KIND_LABELS[value],
}));
const TAB_ID = "design-library";

function DesignLibraryContent() {
  const can = libraryActions(usePermissionChecker());
  const [tab, setTab] = useLibraryTab();
  return (
    <div className="surface-soft">
      <h1 className="sr-only">{L.pageTitle}</h1>
      <PageTabs
        tabs={TABS}
        value={tab}
        onChange={setTab}
        idPrefix={TAB_ID}
        ariaLabel={L.tabsLabel}
      />
      <PageTabPanel idPrefix={TAB_ID} value={tab}>
        {tab === DESIGN_LIBRARY_SAMPLE ? (
          <SampleTab can={can} />
        ) : (
          <LibraryItemTab kind={tab} can={can} />
        )}
      </PageTabPanel>
    </div>
  );
}

/**
 * Kho mẫu (docs 12 §4.13): nền lặp và hình thêm từ file SVG, mẫu chữ và mẫu ghép soạn trên màn riêng. `fonts` là phông của studio,
 * trang nạp vào vì `next/font` chỉ gọi được ở tầng app. Xem cần `design-library:VIEW_PAGE`;
 * thêm / sửa / xoá theo CREATE / UPDATE / DELETE.
 */
export function DesignLibraryPage({ fonts }: { fonts: TextFonts }) {
  return (
    <PermissionBoundary permissions={[DESIGN_LIBRARY_PERMISSIONS.viewPage]} variant="list">
      <TextFontsProvider value={fonts}>
        <DesignLibraryContent />
      </TextFontsProvider>
    </PermissionBoundary>
  );
}
