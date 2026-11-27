import { getHolidayInfo } from './indonesiaHolidays';

export const STANDARD_CAPACITY = 90;
export const MAX_CAPACITY = 110;
export const RATE = 3000;
export const DEFAULT_OFFICER = 'Ucup';
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});
const shortDate = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
});
const longDate = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});
const monthDay = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });
const localDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' });

export const money = (value) => rupiah.format(value || 0);
export const todayInJepara = () => localDay.format(new Date());

function asDate(value) {
  if (!value) return null;
  const day = new Date(String(value).slice(0, 10) + 'T12:00:00');
  return Number.isNaN(day.getTime()) ? null : day;
}

export function reportDate(value, style = 'short') {
  const day = asDate(value);
  if (!day) return value || '—';
  const formatter = style === 'long' ? longDate : style === 'chart' ? monthDay : shortDate;
  return formatter.format(day);
}

export function schedule(value) {
  const day = asDate(value);
  if (!day) return '';
  const holiday = getHolidayInfo(value);
  if (holiday) {
    const joint = holiday.isJointLeave || holiday.type === 'joint_leave';
    return (joint ? 'Cuti bersama · ' : 'Libur nasional · ') + holiday.name;
  }
  if (day.getDay() === 0) return 'Libur Minggu';
  if (day.getDay() === 6) return 'Lembur Sabtu';
  return 'Shift reguler';
}

export function capacityLabel(count) {
  if (count > STANDARD_CAPACITY) return count - STANDARD_CAPACITY + ' motor melebihi standar';
  if (count === STANDARD_CAPACITY) return 'Kapasitas standar penuh';
  if (count >= STANDARD_CAPACITY * 0.7)
    return 'Hampir penuh · sisa ' + (STANDARD_CAPACITY - count) + ' tempat';
  return STANDARD_CAPACITY - count + ' tempat tersedia';
}
