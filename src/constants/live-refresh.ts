/**
 * Màn lấy hàng / cất hàng đang mở thì tự đồng bộ với thao tác của thợ kho trên điện thoại (chỉ đổi cách tải và hiển thị,
 * không đổi nghiệp vụ): làm mới nền mỗi 15 giây khi task chưa kết thúc; tab ẩn thì dừng.
 */
export const PICKING_LIVE_REFRESH_MS = 15_000;
