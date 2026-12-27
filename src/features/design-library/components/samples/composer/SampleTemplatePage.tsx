"use client";

import {
  ADMIN_ROUTES,
  DESIGN_LIBRARY_ERROR_COPY,
  DESIGN_LIBRARY_PERMISSIONS,
  LIBRARY_SAMPLE_LABELS as S,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { libraryActions } from "@/features/design-library/lifecycle";
import { useLibrarySample } from "@/features/design-library/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { TextFontsProvider } from "../../text-fonts";
import { SampleEditor } from "./SampleEditor";

import type { TextFonts } from "@/features/design-library/text/fonts";

const COPY = {
  ...DESIGN_LIBRARY_ERROR_COPY,
  notFoundTitle: S.notFoundTitle,
  notFoundDescription: S.notFoundDescription,
};
const BACK = { href: ADMIN_ROUTES.designLibrary.samples };

interface SampleTemplateProps {
  /** `null` = mẫu mới. */
  id: string | null;
  /** Mẫu mới chép từ mẫu có id này. */
  from?: string;
  /** Địa chỉ trang khách, để vẽ thử mẫu. */
  storefront: string | null;
}

function SampleTemplateContent({ id, from, storefront }: SampleTemplateProps) {
  const can = libraryActions(usePermissionChecker());
  const allowed = can.read && (id !== null || can.create);
  const read = id ?? from;
  const query = useLibrarySample(read ?? "", { enabled: allowed && read !== undefined });
  if (!allowed) return <LoadErrorState error={null} kind="no-read" copy={COPY} back={BACK} />;
  if (read === undefined) return <SampleEditor sample={null} can={can} storefront={storefront} />;
  // Đang soạn mà lần tải nền hỏng thì giữ màn soạn, không thay bằng trang lỗi
  if (query.data)
    return (
      <SampleEditor
        key={read}
        sample={id === null ? null : query.data}
        copyOf={query.data}
        can={can}
        storefront={storefront}
      />
    );
  if (query.isError)
    return (
      <LoadErrorState
        error={query.error}
        copy={COPY}
        back={BACK}
        onRetry={() => void query.refetch()}
      />
    );
  return <PageSkeleton variant="form" />;
}

/** Màn soạn mẫu ghép (docs 12 §4.13, BR-30). `fonts` nạp từ tầng app như trang Kho mẫu. */
export function SampleTemplatePage({
  fonts,
  ...sample
}: SampleTemplateProps & { fonts: TextFonts }) {
  return (
    <PermissionBoundary permissions={[DESIGN_LIBRARY_PERMISSIONS.viewPage]} variant="detail">
      <TextFontsProvider value={fonts}>
        <SampleTemplateContent {...sample} />
      </TextFontsProvider>
    </PermissionBoundary>
  );
}
