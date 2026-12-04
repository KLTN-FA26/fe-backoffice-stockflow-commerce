/** Pure project/SKU selectors; projects come from CustomerProjectsController. */

export interface CustomerProject {
  id: string;
  name: string;
  /** SKU riêng (viết hoa) biết là thuộc dự án — từ yêu cầu báo giá của dự án. */
  skus: string[];
}

export interface ProjectSource {
  projectId?: string | null;
  projectName?: string | null;
  skus?: readonly (string | null | undefined)[];
}

/** Ghép dự án từ các nguồn (yêu cầu trước, báo giá sau), mỗi dự án một mục, SKU không trùng, xếp theo tên. */
export function mergeCustomerProjects(sources: readonly ProjectSource[]): CustomerProject[] {
  const byId = new Map<string, CustomerProject>();
  for (const source of sources) {
    if (!source.projectId) continue;
    const id = source.projectId.toLowerCase();
    const project = byId.get(id) ?? {
      id: source.projectId,
      name: source.projectName ?? "",
      skus: [],
    };
    if (!project.name && source.projectName) project.name = source.projectName;
    for (const sku of source.skus ?? []) {
      const code = sku?.trim().toUpperCase();
      if (code && !project.skus.includes(code)) project.skus.push(code);
    }
    byId.set(id, project);
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
}

/**
 * SKU được chọn cho dòng hàng của báo giá thuộc `projectId`: SKU biết của dự án, thêm SKU đang có trên báo giá cùng dự án
 * (dòng đã lưu không mất). `null` = không lọc (chưa chọn dự án, hoặc chưa biết SKU nào của dự án).
 */
export function projectSkuScope(
  projects: readonly CustomerProject[],
  projectId: string,
  quote?: { projectId?: string | null; lines: readonly { sku: string }[] },
): Set<string> | null {
  if (!projectId) return null;
  const project = projects.find((item) => item.id.toLowerCase() === projectId.toLowerCase());
  const scope = new Set(project?.skus ?? []);
  if (quote?.projectId && quote.projectId.toLowerCase() === projectId.toLowerCase())
    for (const line of quote.lines) scope.add(line.sku.trim().toUpperCase());
  return project || scope.size > 0 ? scope : null;
}

/** Nhãn dự án của một báo giá / dòng danh sách: tên dự án, hoặc nhãn báo giá cũ khi không có dự án. */
export function quoteProjectLabel(
  quote: { projectId?: string | null; projectName?: string | null; noProject?: boolean },
  labels: { legacy: string; unknownProject: string },
): string {
  if (!quote.projectId) return labels.legacy;
  return quote.projectName?.trim() || labels.unknownProject;
}
