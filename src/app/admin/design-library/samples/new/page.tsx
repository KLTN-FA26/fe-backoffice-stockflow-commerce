import { STOREFRONT_URL } from "@/lib/config";

import { SampleTemplatePage } from "@/features/design-library";

import { STUDIO_FONTS } from "../../fonts";

/** `?from=<id>`: ghép mẫu mới từ bản sao của mẫu đó. */
export default async function NewSampleRoute({
  searchParams,
}: PageProps<"/admin/design-library/samples/new">) {
  const { from } = await searchParams;
  return (
    <SampleTemplatePage
      id={null}
      from={typeof from === "string" ? from : undefined}
      storefront={STOREFRONT_URL}
      fonts={STUDIO_FONTS}
    />
  );
}
