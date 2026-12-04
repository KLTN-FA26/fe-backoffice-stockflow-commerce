"use client";

import { useState } from "react";
import { Pencil, Store, StoreIcon } from "lucide-react";

import { CATALOG_LISTING_PERMISSIONS, PRODUCT_PERMISSIONS } from "@/constants/permissions";
import { usePermissionChecker } from "@/lib/auth";
import { DetailPanel, Fact, FactGrid } from "@/components/shared/DetailPanel";
import { FormDialog, FormDialogBody } from "@/components/shared/FormDialog";
import { Button } from "@/components/ui/button";

import { listingErrorMessage } from "../../listing-errors";
import { listingFormSchema, normalizeSlug } from "../../listing-schemas";
import { mayMarkVariant, shelfStateOf } from "../../variant-listing-schemas";
import {
  useSaveVariantListing,
  useSetVariantOnShelf,
  useVariantListing,
} from "../../variant-listing-queries";
import { ProductInput, ProductTextarea } from "../form-controls";
import { Field } from "./Field";

import type { ListingFormValues } from "../../listing-schemas";
import type { VariantListing, VariantShelfState } from "../../variant-listing-schemas";

const SHELF_LABEL: Record<VariantShelfState, string> = {
  on: "Đang trên sàn",
  waiting: "Chờ sản phẩm xuất bản",
  off: "Chưa lên sàn",
};

/**
 * Trang của quy cách trên cửa hàng (kltn-docs 13 BR-18, BR-19; chốt lại 2026-12-02): đường dẫn, SEO và đánh dấu
 * lên sàn. Sản phẩm xuất bản trước rồi mới đánh dấu quy cách (chốt lại 2026-12-04); quy cách cần đang dùng, có ảnh
 * riêng đã đăng, không cần khuôn in (Q14). Gỡ khỏi sàn không ảnh hưởng thiết kế, SKU riêng, báo giá, đơn. UI-only —
 * backend phải re-check (13 BR-19).
 */
export function VariantStorefrontSection({
  productId,
  variantId,
}: {
  productId: string;
  variantId: string;
}) {
  const can = usePermissionChecker();
  const query = useVariantListing(productId, variantId);
  const shelf = useSetVariantOnShelf();
  const [editing, setEditing] = useState(false);
  if (query.isLoading) return <p className="text-ink-tertiary text-[0.8125rem]">Đang tải…</p>;
  if (query.isError || !query.data) {
    return (
      <p role="alert" className="text-danger text-[0.8125rem]">
        {listingErrorMessage(query.error)}
      </p>
    );
  }
  const listing = query.data;
  const state = shelfStateOf(listing);
  // Đánh dấu / gỡ: quyền xuất bản sản phẩm (Q9); slug / SEO: quyền nội dung cửa hàng (13 BR-18).
  const canShelve = can(PRODUCT_PERMISSIONS.approve) && listing.status !== "OBSOLETE";
  const canEdit = can(CATALOG_LISTING_PERMISSIONS.update) && listing.status !== "OBSOLETE";
  // Lỗi báo bằng toast tiếng Việt của `useSetVariantOnShelf`.
  const toggle = () => shelf.mutate({ productId, variantId, publish: !listing.published });
  // Gỡ luôn được; đánh dấu thì sản phẩm phải đã xuất bản — nút vẫn hiện, khoá kèm lý do.
  const markLocked = !listing.published && !mayMarkVariant(listing);
  return (
    <DetailPanel
      title="Trên cửa hàng"
      description="Mỗi quy cách là một trang riêng trên cửa hàng: đường dẫn, SEO và đánh dấu lên sàn."
      actions={
        <div className="flex gap-2">
          {canEdit && (
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" aria-hidden /> Sửa
            </Button>
          )}
          {canShelve && (
            <Button
              type="button"
              size="sm"
              variant={listing.published ? "outline" : "default"}
              onClick={toggle}
              disabled={shelf.isPending || markLocked}
              aria-describedby={markLocked ? "variant-mark-locked" : undefined}
            >
              {listing.published ? (
                <StoreIcon className="size-3.5" aria-hidden />
              ) : (
                <Store className="size-3.5" aria-hidden />
              )}
              {listing.published ? "Gỡ khỏi sàn" : "Đánh dấu lên sàn"}
            </Button>
          )}
        </div>
      }
    >
      <FactGrid columns={4}>
        <Fact label="Trạng thái trên sàn">{SHELF_LABEL[state]}</Fact>
        <Fact label="Đường dẫn (slug)" mono>
          {listing.slug}
        </Fact>
        <Fact label="Tiêu đề SEO">
          <span className="line-clamp-3">{listing.seoTitle || "Chưa đặt"}</span>
        </Fact>
        <Fact label="Mô tả SEO">
          <span className="line-clamp-3">{listing.seoDescription || "Chưa đặt"}</span>
        </Fact>
      </FactGrid>
      {canShelve && markLocked && (
        <p id="variant-mark-locked" className="text-ink-secondary mt-4 text-xs">
          Sản phẩm chưa xuất bản: hãy xuất bản sản phẩm trước rồi mới đánh dấu quy cách lên sàn.
        </p>
      )}
      {state === "waiting" && (
        <p className="text-ink-secondary mt-4 text-xs">
          Quy cách đã đánh dấu, sẽ lên sàn khi sản phẩm được xuất bản.
        </p>
      )}
      <FormDialog open={editing} onOpenChange={setEditing}>
        {editing && <VariantListingForm listing={listing} onDone={() => setEditing(false)} />}
      </FormDialog>
    </DetailPanel>
  );
}

function VariantListingForm({ listing, onDone }: { listing: VariantListing; onDone: () => void }) {
  const [values, setValues] = useState<ListingFormValues>({
    slug: listing.slug,
    seoTitle: listing.seoTitle ?? "",
    seoDescription: listing.seoDescription ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const save = useSaveVariantListing();
  const parsed = listingFormSchema.safeParse(values);
  const issueOf = (field: keyof ListingFormValues) =>
    parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === field)?.message;
  const normalized = normalizeSlug(values.slug);
  // The server's refusal is about what was sent: once a field changes it no longer applies.
  const edit = (patch: Partial<ListingFormValues>) => {
    setError(null);
    setValues((v) => ({ ...v, ...patch }));
  };
  return (
    <FormDialogBody
      title="Trang quy cách trên cửa hàng"
      // BR-09 (kltn-docs 13): the slug is frozen once the variant has been on the storefront.
      description="Quy cách đã từng lên sàn thì không đổi được đường dẫn."
      submitLabel="Lưu"
      canSubmit={parsed.success}
      isPending={save.isPending}
      error={error}
      onSubmit={() => {
        if (!parsed.success) return;
        setError(null);
        save.mutate(
          {
            productId: listing.productId,
            variantId: listing.variantId,
            version: listing.version,
            values: parsed.data,
          },
          { onSuccess: onDone, onError: (e) => setError(listingErrorMessage(e)) },
        );
      }}
      onCancel={onDone}
    >
      <Field
        label="Đường dẫn (slug) *"
        id="variant-slug"
        hint={
          listing.slugLocked
            ? "Đã từng lên sàn: không đổi được"
            : normalized
              ? `Sẽ lưu là: ${normalized}`
              : undefined
        }
        error={values.slug ? issueOf("slug") : undefined}
      >
        <ProductInput
          id="variant-slug"
          value={values.slug}
          disabled={listing.slugLocked}
          autoFocus
          onChange={(e) => edit({ slug: e.target.value })}
          className="font-[family-name:var(--font-mono)]"
        />
      </Field>
      <Field label="Tiêu đề SEO" id="variant-seo-title" error={issueOf("seoTitle")}>
        <ProductInput
          id="variant-seo-title"
          value={values.seoTitle}
          onChange={(e) => edit({ seoTitle: e.target.value })}
        />
      </Field>
      <Field label="Mô tả SEO" id="variant-seo-description" error={issueOf("seoDescription")}>
        <ProductTextarea
          id="variant-seo-description"
          rows={3}
          value={values.seoDescription}
          onChange={(e) => edit({ seoDescription: e.target.value })}
        />
      </Field>
    </FormDialogBody>
  );
}
