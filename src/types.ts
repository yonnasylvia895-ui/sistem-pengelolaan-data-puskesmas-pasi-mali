export type MenuId = 'dashboard' | 'pasien' | 'kamar' | 'rawat-inap' | 'laporan';

export type JenisKelamin = 'Laki-laki' | 'Perempuan';

export type StaffRole = 'admin' | 'petugas' | 'pending';

export interface Pasien {
  id: string;
  nik?: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  tanggalLahir: string;
  alamat: string;
  nomorTelepon: string;
}

export interface Kamar {
  id: string;
  namaKamar: 'Kamar Pria' | 'Kamar Wanita';
  untukJenisKelamin: JenisKelamin;
  jumlahBed: number;
}

export interface RawatInap {
  id: string;
  pasienId: string;
  kamarId: string;
  nomorBed: number;
  tanggalMasuk: string;
  tanggalKeluar: string;
  keluhan?: string;
  diagnosis?: string;
  catatanTambahan?: string;
  pasienNamaFallback?: string;
  pasienNikFallback?: string;
  pasienJenisKelaminFallback?: JenisKelamin;
  kamarNamaFallback?: string;
}

export interface PetugasSession {
  uid: string;
  email: string;
  namaLengkap: string;
  jabatan: string;
  role: StaffRole;
}

export interface StaffUserRecord {
  uid: string;
  email: string;
  namaLengkap: string;
  jabatan: string;
  role: StaffRole;
}
