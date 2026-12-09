export type MenuId = 'dashboard' | 'pasien' | 'kamar' | 'rawat-inap' | 'laporan';

export type JenisKelamin = 'Laki-laki' | 'Perempuan';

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
  username: string;
  namaLengkap: string;
  jabatan: string;
}
