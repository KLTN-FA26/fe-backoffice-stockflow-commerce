"use client";

import { RESPONSIBLE_TO_ME_LABELS } from "@/constants/labels-nav";

import { looksAfterCustomers, useWorkProfile } from "@/components/backoffice/work-profiles";
import { ToolbarSwitch } from "@/components/shared/ListToolbar";

/**
 * "Khách của tôi" on the bar of a list. Only Sales staff look after customers, so for an accountant, a sales manager or a
 * warehouse the switch could do nothing but empty the list: they see it only while a link has it on, to turn it off.
 */
export function ResponsibleToMeSwitch({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
}) {
  const { profile } = useWorkProfile();
  if (!checked && !looksAfterCustomers(profile)) return null;
  return (
    <ToolbarSwitch
      label={RESPONSIBLE_TO_ME_LABELS.toggle}
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  );
}
