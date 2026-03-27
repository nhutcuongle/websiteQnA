// frontend/src/utils/formatTime.js

export function formatTime(date) {
  const now = new Date();
  const diff = (now - new Date(date)) / 1000; // tính chênh lệch giây

  if (diff < 60) return "vừa xong";
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} ngày trước`;

  // Nếu quá 7 ngày, hiển thị ngày tháng
  return new Date(date).toLocaleDateString();
}
