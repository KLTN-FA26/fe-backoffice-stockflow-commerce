"use client";

import {
  ADMIN_ROUTES,
  DESIGN_LIBRARY_ERROR_COPY,
  DESIGN_LIBRARY_PERMISSIONS,
  TEXT_TEMPLATE_LABELS as T,
} from "@/constants";

import { usePermissionChecker } from "@/lib/auth";
import { PermissionBoundary } from "@/lib/auth/components/PermissionBoundary";

import { libraryActions } from "@/features/design-library/lifecycle";
import { useLibraryGroups, useLibraryText } from "@/features/design-library/queries";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

import { TextFontsProvider } from "../text-fonts";
import { TextEditor } from "./TextEditor";

import type { TextFonts } from "@/features/design-library/text/fonts";

const COPY = {
  ...DESIGN_LIBRARY_ERROR_COPY,
  notFoundTitle: T.notFoundTitle,
  notFoundDescription: T.notFoundDescription,
};
const BACK = { href: ADMIN_ROUTES.designLibrary.texts };

function TextTemplateContent({ id }: { id: string | null }) {
  const can = libraryActions(usePermissionChecker());
  const allowed = can.read && (id !== null || can.create);
  const query = useLibraryText(id ?? "", { enabled: allowed && id !== null });
  const groups = useLibraryGroups("TEXT", { enabled: can.read }).data ?? [];
  if (!allowed) return <LoadErrorState error={null} kind="no-read" copy={COPY} back={BACK} />;
  if (id === null) return <TextEditor text={null} groups={groups} can={can} />;
  // Đang soạn mà lần tải nền hỏng thì giữ màn soạn, không thay bằng trang lỗi
  if (query.data) return <TextEditor key={id} text={query.data} groups={groups} can={can} />;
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

/** Màn soạn mẫu chữ (docs 12 §4.13, BR-28); `id` null = mẫu mới. `fonts` nạp từ tầng app như trang Kho mẫu. */
export function TextTemplatePage({ id, fonts }: { id: string | null; fonts: TextFonts }) {
  return (
    <PermissionBoundary permissions={[DESIGN_LIBRARY_PERMISSIONS.viewPage]} variant="detail">
      <TextFontsProvider value={fonts}>
        <TextTemplateContent id={id} />
      </TextFontsProvider>
    </PermissionBoundary>
  );
}
