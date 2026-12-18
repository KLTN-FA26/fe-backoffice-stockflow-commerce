import { PrintMethodEditor } from "@/features/print-method";

export default async function PrintMethodPage({ params }: PageProps<"/admin/print-methods/[id]">) {
  const { id } = await params;
  return <PrintMethodEditor id={id} />;
}
