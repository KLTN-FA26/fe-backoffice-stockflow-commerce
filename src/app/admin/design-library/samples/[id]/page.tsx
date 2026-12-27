import { STOREFRONT_URL } from "@/lib/config";

import { SampleTemplatePage } from "@/features/design-library";

import { STUDIO_FONTS } from "../../fonts";

export default async function SampleRoute({
  params,
}: PageProps<"/admin/design-library/samples/[id]">) {
  const { id } = await params;
  return <SampleTemplatePage id={id} storefront={STOREFRONT_URL} fonts={STUDIO_FONTS} />;
}
