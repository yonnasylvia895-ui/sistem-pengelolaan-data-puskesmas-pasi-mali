import { Pasien } from '../types';

const BULAN_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const BULAN_LENGKAP_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatTanggalId(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, monthStr, dayStr] = parts;
  const monthIdx = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return isoDate;
  }
  return `${day} ${BULAN_ID[monthIdx]} ${year}`;
}

export function formatTanggalLengkapId(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, monthStr, dayStr] = parts;
  const monthIdx = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return isoDate;
  }
  return `${day} ${BULAN_LENGKAP_ID[monthIdx]} ${year}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function isSedangDirawat(tanggalKeluar: string): boolean {
  return !tanggalKeluar || tanggalKeluar.trim() === '';
}

export function maskNik(nik?: string): string {
  const clean = (nik || '').replace(/\s+/g, '');
  if (!clean) return '-';
  if (clean.length <= 6) {
    return `${clean.slice(0, 2)}${'•'.repeat(Math.max(2, clean.length - 2))}`;
  }
  const visibleStart = clean.slice(0, 4);
  const visibleEnd = clean.slice(-4);
  const maskedMiddle = '•'.repeat(Math.max(4, clean.length - 8));
  return `${visibleStart}${maskedMiddle}${visibleEnd}`;
}

export function hitungUmurDariTanggalLahir(
  tanggalLahir?: string
): number | undefined {
  if (!tanggalLahir) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tanggalLahir.trim());
  if (!match) return undefined;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const dob = new Date(year, month, day);
  if (Number.isNaN(dob.getTime())) return undefined;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : 0;
}

export function resolveUmurPasien(
  pasien?: Pick<Pasien, 'umur' | 'tanggalLahir'>
): number | undefined {
  if (!pasien) return undefined;
  if (pasien.tanggalLahir) {
    const calculated = hitungUmurDariTanggalLahir(pasien.tanggalLahir);
    if (calculated !== undefined) return calculated;
  }
  return typeof pasien.umur === 'number' &&
    !Number.isNaN(pasien.umur) &&
    pasien.umur >= 0
    ? pasien.umur
    : undefined;
}

export function formatUmur(umur?: number | null): string {
  if (typeof umur !== 'number' || Number.isNaN(umur) || umur < 0) return '-';
  return `${umur} tahun`;
}
