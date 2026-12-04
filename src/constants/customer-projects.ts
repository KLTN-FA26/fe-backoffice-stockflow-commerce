/** CustomerProjectsController; relative to /api/v1. */
export const CUSTOMER_PROJECTS_API = (customerId: string) =>
  `/customers/${encodeURIComponent(customerId)}/design-projects`;
export const CUSTOMER_PROJECTS_QUERY_ROOT = ["customer-projects"] as const;
