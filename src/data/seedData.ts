import { Kamar, ObatPasien, Pasien, RawatInap } from '../types';

export const OFFICIAL_LOGO_URL = '/assets/aistudio/logo_puskesmas_3ea715e0.png';

export const STORAGE_KEYS = {
  PASIEN: 'puskesmas_pasi_mali_pasien_v2',
  KAMAR: 'puskesmas_pasi_mali_kamar_v2',
  RAWAT_INAP: 'puskesmas_pasi_mali_rawat_inap_v2',
  OBAT_PASIEN: 'puskesmas_pasi_mali_obat_pasien_v1',
  SESSION: 'puskesmas_pasi_mali_session_v1',
} as const;

export const INITIAL_OBAT_PASIEN: ObatPasien[] = [];

export const PETUGAS_ACCOUNTS = [
  {
    username: 'petugas',
    password: '123456',
    namaLengkap: 'Petugas Administrasi',
    jabatan: 'Petugas Rawat Inap',
  },
  {
    username: 'admin',
    password: '123456',
    namaLengkap: 'Kepala Ruangan Pasi Mali',
    jabatan: 'Koordinator Rawat Inap',
  },
];

export const INITIAL_PASIEN: Pasien[] = [
  {
    id: 'psn-001',
    nik: '7301011504820001',
    nama: 'Ahmad Fauzi',
    jenisKelamin: 'Laki-laki',
    tanggalLahir: '1982-04-15',
    alamat: 'Jl. Poros Pasi Mali No. 12, Kec. Pasi Mali',
    nomorTelepon: '081244556677',
  },
  {
    id: 'psn-002',
    nik: '7301016208910002',
    nama: 'Siti Aminah',
    jenisKelamin: 'Perempuan',
    tanggalLahir: '1991-08-22',
    alamat: 'Dusun Lambara, Desa Pasi Mali',
    nomorTelepon: '085233445588',
  },
  {
    id: 'psn-003',
    nik: '7301010311750001',
    nama: 'Rahmat Hidayat',
    jenisKelamin: 'Laki-laki',
    tanggalLahir: '1975-11-03',
    alamat: 'Jl. Pelabuhan Rakyat No. 5, Pasi Mali',
    nomorTelepon: '081355667799',
  },
  {
    id: 'psn-004',
    nik: '7301015902980003',
    nama: 'Nurhayati Mansur',
    jenisKelamin: 'Perempuan',
    tanggalLahir: '1998-02-19',
    alamat: 'Dusun Timur, Desa Pasi Mali',
    nomorTelepon: '082199887766',
  },
  {
    id: 'psn-005',
    nik: '7301013006680001',
    nama: 'Hendri Gunawan',
    jenisKelamin: 'Laki-laki',
    tanggalLahir: '1968-06-30',
    alamat: 'Jl. Kesehatan No. 8, Pasi Mali',
    nomorTelepon: '085311223344',
  },
  {
    id: 'psn-006',
    nik: '7301015009030002',
    nama: 'Kartini Rahman',
    jenisKelamin: 'Perempuan',
    tanggalLahir: '2003-09-10',
    alamat: 'Dusun Barat, Desa Pasi Mali',
    nomorTelepon: '081277889900',
  },
];

export const INITIAL_KAMAR: Kamar[] = [
  {
    id: 'kmr-pria',
    namaKamar: 'Kamar Pria',
    untukJenisKelamin: 'Laki-laki',
    jumlahBed: 4,
  },
  {
    id: 'kmr-wanita',
    namaKamar: 'Kamar Wanita',
    untukJenisKelamin: 'Perempuan',
    jumlahBed: 4,
  },
];

export const INITIAL_RAWAT_INAP: RawatInap[] = [
  {
    id: 'ri-001',
    pasienId: 'psn-001',
    kamarId: 'kmr-pria',
    nomorBed: 1,
    tanggalMasuk: '2026-11-20',
    tanggalKeluar: '',
    pasienNamaFallback: 'Ahmad Fauzi',
    pasienJenisKelaminFallback: 'Laki-laki',
    kamarNamaFallback: 'Kamar Pria',
  },
  {
    id: 'ri-002',
    pasienId: 'psn-002',
    kamarId: 'kmr-wanita',
    nomorBed: 1,
    tanggalMasuk: '2026-11-21',
    tanggalKeluar: '',
    pasienNamaFallback: 'Siti Aminah',
    pasienJenisKelaminFallback: 'Perempuan',
    kamarNamaFallback: 'Kamar Wanita',
  },
  {
    id: 'ri-003',
    pasienId: 'psn-003',
    kamarId: 'kmr-pria',
    nomorBed: 2,
    tanggalMasuk: '2026-11-22',
    tanggalKeluar: '',
    pasienNamaFallback: 'Rahmat Hidayat',
    pasienJenisKelaminFallback: 'Laki-laki',
    kamarNamaFallback: 'Kamar Pria',
  },
  {
    id: 'ri-004',
    pasienId: 'psn-004',
    kamarId: 'kmr-wanita',
    nomorBed: 2,
    tanggalMasuk: '2026-11-14',
    tanggalKeluar: '2026-11-18',
    pasienNamaFallback: 'Nurhayati Mansur',
    pasienJenisKelaminFallback: 'Perempuan',
    kamarNamaFallback: 'Kamar Wanita',
  },
  {
    id: 'ri-005',
    pasienId: 'psn-005',
    kamarId: 'kmr-pria',
    nomorBed: 3,
    tanggalMasuk: '2026-11-10',
    tanggalKeluar: '2026-11-15',
    pasienNamaFallback: 'Hendri Gunawan',
    pasienJenisKelaminFallback: 'Laki-laki',
    kamarNamaFallback: 'Kamar Pria',
  },
];

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, data: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
