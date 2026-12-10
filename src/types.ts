export type MenuId =
  | 'dashboard'
  | 'pasien'
  | 'kamar'
  | 'rawat-inap'
  | 'obat-pasien'
  | 'laporan';

export type JenisKelamin = 'Laki-laki' | 'Perempuan';

export type StatusObat = 'Belum Diberikan' | 'Sudah Diberikan';

export interface Pasien {
  id: string;
  nik?: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  tanggalLahir: string;
  umur?: number;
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
  umur?: number;
  tensiDarah?: string;
  beratBadan?: string;
  tinggiBadan?: string;
  riwayatPenyakit?: string;
  keluhan?: string;
  diagnosis?: string;
  catatanTambahan?: string;
  pasienNamaFallback?: string;
  pasienNikFallback?: string;
  pasienJenisKelaminFallback?: JenisKelamin;
  kamarNamaFallback?: string;
}

export interface ObatPasien {
  id: string;
  pasienId: string;
  rawatInapId: string;
  namaObat: string;
  dosis: string;
  jumlah: string;
  aturanPakai: string;
  waktuPemberian: string;
  tanggalPemberian: string;
  status: StatusObat;
  catatanTambahan?: string;
  pasienNamaFallback?: string;
  pasienNikFallback?: string;
  kamarNamaFallback?: string;
  nomorBedFallback?: number;
  tanggalMasukFallback?: string;
}

export interface PetugasSession {
  username: string;
  namaLengkap: string;
  jabatan: string;
}
