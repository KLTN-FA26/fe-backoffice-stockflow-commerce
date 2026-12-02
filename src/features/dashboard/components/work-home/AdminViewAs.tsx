"use client";

import { Eye } from "lucide-react";

import { ADMIN_HOME_LABELS as L } from "@/constants/dashboard";
import { WORK_PROFILE_LABELS } from "@/constants/labels-nav";

import { Button } from "@/components/ui/button";

import { WorkCard } from "./WorkCard";

import type { WorkProfileChoice, WorkProfileKey } from "@/components/backoffice/work-profiles";

interface AdminViewAsProps {
  /** Hồ sơ công việc người quản trị khớp (theo quyền đặc trưng, §E1). */
  matching: readonly WorkProfileKey[];
  onProfileChange: (choice: WorkProfileChoice) => void;
  /** Xem trang việc của kho và sản xuất; vắng khi người xem không có hàng nào của bộ đó. */
  onViewOperations?: (() => void) | undefined;
  className?: string;
}

/**
 * "Xem việc như một vai trò": đổi bố cục qua đúng cơ chế của ô chuyển bố cục ở sidebar (lưu theo người dùng) — chỉ đổi
 * menu và trang này, không cấp hay bớt quyền. "Kho & sản xuất" chỉ đổi trang này (khoá URL `view`).
 */
export function AdminViewAs({
  matching,
  onProfileChange,
  onViewOperations,
  className,
}: AdminViewAsProps) {
  return (
    <WorkCard id="admin-view-as" title={L.viewAs} icon={Eye} className={className}>
      <p className="text-ink-tertiary px-3 text-xs">{L.viewAsHint}</p>
      <div className="flex flex-wrap gap-2 px-3 pt-2 pb-1">
        {matching.map((key) => (
          <Button
            key={key}
            type="button"
            variant="outline"
            size="sm"
            className="h-7"
            onClick={() => onProfileChange(key)}
          >
            {WORK_PROFILE_LABELS[key]}
          </Button>
        ))}
        {onViewOperations && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7"
            onClick={onViewOperations}
          >
            {L.operations}
          </Button>
        )}
      </div>
    </WorkCard>
  );
}
