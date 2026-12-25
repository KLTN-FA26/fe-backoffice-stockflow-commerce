"use client";

import { useState } from "react";
import { Pencil, Plus, Star, Trash2, Users } from "lucide-react";

import {
  CUSTOMER_CONTACT_LABELS as L,
  CUSTOMER_CONTACT_LIMIT,
} from "@/constants/labels-customer-contacts";
import {
  contactErrorMessage,
  useDeleteContact,
  useMakeContactPrimary,
} from "@/features/customer/contacts-mutations";
import { useCustomerContacts } from "@/features/customer/queries";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTable } from "@/components/shared/DataTable";
import { DetailPanel } from "@/components/shared/DetailPanel";
import { EmailText } from "@/components/shared/EmailText";
import { EmptyState } from "@/components/shared/EmptyState";
import { rowActionsColumn } from "@/components/shared/RowActionsMenu";
import { Skeleton } from "@/components/shared/Skeleton";
import { toast } from "@/components/shared/Toast";
import { CELL } from "@/components/shared/column-helpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { ContactDialog } from "./ContactDialog";

import type { ColumnDef } from "@/components/shared/DataTable";
import type { CustomerContact } from "@/features/customer/types";
import { formatPhone } from "@/lib/format";

const IN_TABLE_EMPTY = "rounded-none border-0 bg-transparent py-8 whitespace-normal";
const DASH = <span className="text-ink-tertiary">—</span>;

type Editing = { mode: "add" } | { mode: "edit"; contact: CustomerContact } | null;

function columns(
  canUpdate: boolean,
  total: number,
  act: {
    edit: (row: CustomerContact) => void;
    primary: (row: CustomerContact) => void;
    remove: (row: CustomerContact) => void;
  },
): ColumnDef<CustomerContact>[] {
  const base: ColumnDef<CustomerContact>[] = [
    {
      key: "name",
      header: L.col.name,
      cell: (row) => (
        <span className="block min-w-0">
          <span className="text-ink-primary flex items-center gap-2 font-medium">
            <span className="truncate" title={row.fullName}>
              {row.fullName}
            </span>
            {row.primary && (
              <Badge variant="outline" className="shrink-0">
                {L.primary}
              </Badge>
            )}
          </span>
          {row.jobTitle && (
            <span className="text-ink-tertiary block truncate text-xs" title={row.jobTitle}>
              {row.jobTitle}
            </span>
          )}
        </span>
      ),
    },
    {
      key: "phone",
      header: L.col.phone,
      cell: (row) =>
        row.phone ? (
          <span className={`${CELL.ref} tabular-nums`}>{formatPhone(row.phone)}</span>
        ) : (
          DASH
        ),
    },
    {
      key: "email",
      header: L.col.email,
      cell: (row) => (row.email ? <EmailText email={row.email} className={CELL.text} /> : DASH),
    },
    {
      key: "note",
      header: L.col.note,
      cell: (row) =>
        row.note ? (
          <span className={`${CELL.text} block max-w-64 truncate`} title={row.note}>
            {row.note}
          </span>
        ) : (
          DASH
        ),
    },
  ];
  if (!canUpdate) return base;
  return [
    ...base,
    rowActionsColumn<CustomerContact>((row) => {
      // BE 409 PRIMARY_REQUIRED: liên hệ chính chỉ xoá được khi là người duy nhất
      const primaryLocked = row.primary && total > 1;
      return {
        label: L.actions.menu(row.fullName),
        actions: [
          { label: L.actions.edit, icon: Pencil, onSelect: () => act.edit(row) },
          ...(row.primary
            ? []
            : [{ label: L.actions.setPrimary, icon: Star, onSelect: () => act.primary(row) }]),
          {
            label: L.actions.delete,
            icon: Trash2,
            danger: true,
            disabled: primaryLocked,
            hint: primaryLocked ? L.actions.primaryLocked : undefined,
            onSelect: () => act.remove(row),
          },
        ],
      };
    }),
  ];
}

/**
 * "Người liên hệ" của công ty khách (HOP-DONG-API-B §B2): tối đa 20, đúng một người là chính. E-mail và điện thoại của hồ
 * sơ khách giữ nguyên (e-mail đăng nhập cổng) — danh sách này không ghi đè. Đọc `customer-customers:READ`, thêm / sửa /
 * đặt chính / xoá `customer-customers:UPDATE`.
 */
export function ContactsSection({
  customerId,
  canRead,
  canUpdate,
}: {
  customerId: string;
  canRead: boolean;
  canUpdate: boolean;
}) {
  const query = useCustomerContacts(customerId, canRead);
  const [editing, setEditing] = useState<Editing>(null);
  const [removing, setRemoving] = useState<CustomerContact | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const makePrimary = useMakeContactPrimary();
  const remove = useDeleteContact();
  if (!canRead) return null;

  const rows = query.data ?? [];
  const full = rows.length >= CUSTOMER_CONTACT_LIMIT;
  // Bản mới nhất trong danh sách: dialog thấy version mới khi danh sách tải lại sau 409. Người khác vừa xoá liên hệ này
  // thì giữ bản đã mở: dialog còn đó, báo "đã bị xoá" và không mất chữ đang gõ.
  const editingContact =
    editing?.mode === "edit"
      ? (rows.find((row) => row.contactId === editing.contact.contactId) ?? editing.contact)
      : null;

  const add = canUpdate ? (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={full || !query.isSuccess}
      title={full ? L.limitReached : undefined}
      onClick={() => setEditing({ mode: "add" })}
    >
      <Plus className="size-3.5" aria-hidden />
      {full ? L.limitReached : L.add}
    </Button>
  ) : null;

  const table = columns(canUpdate, rows.length, {
    edit: (row) => setEditing({ mode: "edit", contact: row }),
    primary: (row) =>
      makePrimary.mutate(
        { customerId, contactId: row.contactId },
        {
          onSuccess: () => toast.success(L.primarySet(row.fullName)),
          onError: (failure) => toast.error(contactErrorMessage(failure)),
        },
      ),
    remove: (row) => {
      setRemoveError(null);
      setRemoving(row);
    },
  });

  return (
    <DetailPanel title={L.title} count={query.isSuccess ? rows.length : undefined} actions={add}>
      {query.isPending && <Skeleton className="h-24" />}
      {query.isError && (
        <p role="alert" className="text-danger text-[0.8125rem]">
          {L.loadError}{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            {L.retry}
          </button>
        </p>
      )}
      {query.isSuccess && (
        <DataTable
          data={rows}
          columns={table}
          rowKey={(row) => row.contactId}
          dense
          pageSize={CUSTOMER_CONTACT_LIMIT}
          emptyState={
            <EmptyState
              className={IN_TABLE_EMPTY}
              icon={<Users className="size-8" />}
              title={L.empty}
              description={L.emptyHint}
            />
          }
        />
      )}
      <ContactDialog
        customerId={customerId}
        contact={editingContact}
        first={editing?.mode === "add" && rows.length === 0}
        open={editing != null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
      <ConfirmDialog
        open={removing != null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={L.confirmDelete.title}
        description={removing ? L.confirmDelete.description(removing.fullName) : ""}
        confirmLabel={L.confirmDelete.confirm}
        variant="danger"
        loading={remove.isPending}
        closeOnConfirm={false}
        error={removeError}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(
            { customerId, contactId: removing.contactId },
            {
              onSuccess: () => setRemoving(null),
              onError: (failure) => setRemoveError(contactErrorMessage(failure)),
            },
          );
        }}
      />
    </DetailPanel>
  );
}
