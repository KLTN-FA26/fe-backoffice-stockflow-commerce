/** Feature public API — Di chuyển nội bộ (docs 11), `POST /inventory/movements`. */
export { MoveCreate } from "./components/MoveCreate";
export { MoveCreatePage } from "./components/MoveCreatePage";
export { moveErrorView } from "./errors";
export { moveCreateInput } from "./schemas";
export type { MovedCarton, MoveCreateInput } from "./types";
export type { DestinationMap, DestinationMapProps } from "./components/destination-map";
