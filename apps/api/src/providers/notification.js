const subjects = {
  PENDING_PAYMENT: 'Giữ phòng trong 15 phút',
  PAID: 'Đã nhận thanh toán mô phỏng',
  CONFIRMED: 'Đã xác nhận đặt phòng',
  CANCELLED: 'Đơn đã hủy',
  CHECKED_IN: 'Đã nhận phòng',
  COMPLETED: 'Đã trả phòng',
  REFUND_REQUEST: 'Chờ duyệt hoàn',
  REFUNDED: 'Đã hoàn tiền mô phỏng',
  REFUND_REJECTED: 'Yêu cầu hoàn bị từ chối',
  CHANGE: 'Đã đổi lịch lưu trú',
  EXPIRED: 'Đã hết hạn giữ phòng',
  NO_SHOW: 'Quá giờ nhận phòng',
  ARRIVAL: 'Nhắc nhận phòng ngày mai',
  DEPARTURE: 'Nhắc trả phòng ngày mai',
}
const formatDay = (value) => {
  const date = String(value || '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join('/') : null
}
export function notificationMessage(template, b) {
  const title = subjects[template] || 'Cập nhật đơn'
  const dates = [formatDay(b.checkIn), formatDay(b.checkOut)]
  const text = [
    'VNHotel · ĐỒ ÁN MÔ PHỎNG',
    title,
    'Mã đơn: ' + b.code,
    ...(dates.every(Boolean) ? ['Nhận phòng: ' + dates[0], 'Trả phòng: ' + dates[1]] : []),
    'Tổng đơn: ' + Number(b.total).toLocaleString('vi-VN') + ' VNĐ',
    'Bạn có thể xem chi tiết trong mục Đơn của tôi.',
    'Đây là giao dịch thử nghiệm, không thu tiền thật. Không chuyển tiền hoặc gửi giấy tờ tùy thân.',
  ].join('\n')
  return { subject: 'MÔ PHỎNG · ' + title + ' · ' + b.code, text }
}
