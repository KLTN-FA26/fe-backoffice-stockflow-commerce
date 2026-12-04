"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ToggleLeft, ToggleRight } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FREIGHT_ERROR_MESSAGES, FREIGHT_SETTINGS_LABELS as L } from "@/constants/labels-freight";
import { FREIGHT_NOTE_MAX } from "@/constants/numbers";

import { apiErrorMessage } from "@/lib/api/error-message";
import { formatDateTime } from "@/lib/format/date";

import { LoadErrorState } from "@/components/backoffice/LoadErrorState";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FORM_TEXTAREA_CLASS } from "@/components/shared/form-control-classes";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { FormField, fieldA11y } from "@/components/shared/FormField";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { useUpdateConsolidationSetting } from "../mutations";
import { useConsolidationSetting } from "../queries";
import { consolidationSettingFormSchema } from "../schemas";
import { FREIGHT_SETTINGS_COPY } from "./copy";
import { SettingFactsSkeleton } from "./SettingFactsSkeleton";

import type { ConsolidationSetting, ConsolidationSettingFormValues } from "../types";

/** Hộp xác nhận bật / tắt (VC-13, S5): giá trị mới là đảo giá trị đang có, ghi chú tuỳ chọn vào nhật ký. */
function SwitchDialog({
  setting,
  onClose,
}: {
  setting: ConsolidationSetting;
  onClose: () => void;
}) {
  const update = useUpdateConsolidationSetting();
  const [error, setError] = useState<string | null>(null);
  const turningOn = !setting.consolidationAllowed;
  const form = useForm<ConsolidationSettingFormValues>({
    resolver: zodResolver(consolidationSettingFormSchema),
    mode: "onChange",
    defaultValues: { note: "" },
  });
  const noteError = form.formState.errors.note?.message;
  const submit = form.handleSubmit(({ note }) => {
    setError(null);
    update.mutate(
      { version: setting.version, consolidationAllowed: turningOn, note },
      { onSuccess: onClose, onError: (e) => setError(apiErrorMessage(e, FREIGHT_ERROR_MESSAGES)) },
    );
  });
  return (
    <FormDialog open onOpenChange={(next) => !next && !update.isPending && onClose()}>
      <FormDialogBody
        title={turningOn ? L.turnOnTitle : L.turnOffTitle}
        description={turningOn ? L.turnOnDescription : L.turnOffDescription}
        submitLabel={turningOn ? L.turnOn : L.turnOff}
        canSubmit={form.formState.isValid}
        isPending={update.isPending}
        error={error}
        onSubmit={() => void submit()}
        onCancel={onClose}
      >
        <FormField id="consolidation-note" label={L.note} error={noteError} hint={L.noteHint}>
          <Textarea
            {...fieldA11y("consolidation-note", noteError, true)}
            rows={2}
            maxLength={FREIGHT_NOTE_MAX}
            className={FORM_TEXTAREA_CLASS}
            {...form.register("note")}
          />
        </FormField>
      </FormDialogBody>
    </FormDialog>
  );
}

/**
 * Công tắc "cho ghép đơn trên xe" (QUYET-DINH VC-13): chỉ hiện với người giữ `fulfillment-consolidation-settings:READ`, bật /
 * tắt chỉ với `:UPDATE` (Quản trị hệ thống). Mặc định tắt; chỉ áp cho kế hoạch lập mới.
 */
export function ConsolidationSettingCard({ canEdit }: { canEdit: boolean }) {
  const query = useConsolidationSetting(true);
  const [confirming, setConfirming] = useState(false);
  if (query.isError)
    return (
      <LoadErrorState
        inline
        error={query.error}
        copy={FREIGHT_SETTINGS_COPY}
        onRetry={() => void query.refetch()}
      />
    );
  const setting = query.data;
  const on = setting?.consolidationAllowed ?? false;
  const Icon = on ? ToggleLeft : ToggleRight;
  return (
    <DetailPanel
      title={L.switchTitle}
      description={L.switchDescription(canEdit)}
      actions={
        canEdit && setting ? (
          <Button size="sm" variant="outline" onClick={() => setConfirming(true)}>
            <Icon className="size-3.5" aria-hidden /> {on ? L.turnOff : L.turnOn}
          </Button>
        ) : undefined
      }
    >
      {setting ? <SwitchFacts setting={setting} /> : <SettingFactsSkeleton facts={2} />}
      {confirming && setting && (
        <SwitchDialog setting={setting} onClose={() => setConfirming(false)} />
      )}
    </DetailPanel>
  );
}

function SwitchFacts({ setting }: { setting: ConsolidationSetting }) {
  const on = setting.consolidationAllowed;
  return (
    <FactGrid columns={3}>
      <Fact label={L.switchState}>
        {on ? L.switchOn : L.switchOff}
        <span className="text-ink-tertiary block font-normal">
          {on ? L.switchOnMeaning : L.switchOffMeaning}
        </span>
      </Fact>
      <Fact label={L.updated}>
        {setting.updatedAt ? formatDateTime(setting.updatedAt) : L.never}
        {setting.updatedByName && (
          <span className="text-ink-tertiary block font-normal">{setting.updatedByName}</span>
        )}
      </Fact>
    </FactGrid>
  );
}
