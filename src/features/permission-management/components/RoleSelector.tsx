import { Label } from "@/components/ui/label";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shared/combobox-select";
import { TitledSelectContent } from "@/components/shared/TitledSelectContent";
import { FORM_SELECT_CLASS } from "@/components/shared/form-control-classes";
import { roleName } from "@/lib/references/role-options";

import type { RoleResponse } from "../types";

interface RoleSelectorProps {
  disabled?: boolean;
  roles: readonly RoleResponse[];
  value: string;
  onChange: (roleCode: string) => void;
}

export function RoleSelector({ roles, value, onChange, disabled }: RoleSelectorProps) {
  return (
    <div className="border-border-default bg-bg-surface rounded-[var(--card-radius)] border p-4 shadow-(--card-shadow)">
      <Label htmlFor="permission-role" className="text-ink-primary text-sm font-semibold">
        Vai trò
      </Label>
      <p className="text-ink-secondary mt-1 text-xs">Chọn vai trò để xem ma trận quyền.</p>
      <Select disabled={disabled} value={value} onValueChange={onChange}>
        <SelectTrigger
          id="permission-role"
          aria-label="Chọn vai trò để xem ma trận quyền"
          className={`${FORM_SELECT_CLASS} mt-3 sm:max-w-md`}
        >
          <SelectValue placeholder="Chọn vai trò" />
        </SelectTrigger>
        <TitledSelectContent title={"Vai trò"}>
          {roles.map((role) => (
            <SelectItem key={role.code} value={role.code}>
              {roleName(role)}
            </SelectItem>
          ))}
        </TitledSelectContent>
      </Select>
    </div>
  );
}
