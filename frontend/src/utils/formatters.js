export const MORNING_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

export const STATUS_STYLES = {
  booked: 'bg-status-booked-bg text-status-booked-text',
  'checked-in': 'bg-status-checked-in-bg text-status-checked-in-text',
  'in-consultation': 'bg-status-in-consultation-bg text-status-in-consultation-text',
  completed: 'bg-status-completed-bg text-status-completed-text',
  cancelled: 'bg-status-cancelled-bg text-status-cancelled-text',
};

export const STATUS_LABELS = {
  booked: 'Booked',
  'checked-in': 'Checked-in',
  'in-consultation': 'In-consultation',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const NEXT_STATUS_ACTION = {
  booked: { next: 'checked-in', label: 'Mark Checked-in' },
  'checked-in': { next: 'in-consultation', label: 'Start Consultation' },
  'in-consultation': { next: 'completed', label: 'Mark Completed' },
};

export function formatRupees(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatDisplayDate(dateInput) {
  if (!dateInput) return '';
  const str = typeof dateInput === 'string' ? dateInput.slice(0, 10) : dateInput.toISOString().slice(0, 10);
  const parts = str.split('-');
  if (parts.length !== 3) return str;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${months[monthIdx] || parts[1]} ${parts[0]}`;
}

export function getTodayYmd() {
  return new Date().toISOString().slice(0, 10);
}
