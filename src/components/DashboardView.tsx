import React from 'react';
import {
  ArrowRight,
  BedDouble,
  CheckCircle2,
  ClipboardList,
  Plus,
  Users,
} from 'lucide-react';
import { Kamar, MenuId, Pasien, RawatInap } from '../types';
import { formatTanggalId, isSedangDirawat } from '../utils/format';

interface DashboardViewProps {
  pasienList: Pasien[];
  kamarList: Kamar[];
  rawatInapList: RawatInap[];
  petugasNama: string;
  onNavigate: (menu: MenuId) => void;
}

export function DashboardView({
  pasienList,
  kamarList,
  rawatInapList,
  petugasNama,
  onNavigate,
}: DashboardViewProps) {
  const activeInpatients = rawatInapList.filter((item) =>
    isSedangDirawat(item.tanggalKeluar)
  );
  const dischargedCount = rawatInapList.length - activeInpatients.length;

  const totalBed = kamarList.reduce((sum, k) => sum + k.jumlahBed, 0);
  const bedTerisi = activeInpatients.length;
  const bedTersedia = Math.max(0, totalBed - bedTerisi);

  const pasienPria = pasienList.filter(
    (p) => p.jenisKelamin === 'Laki-laki'
  ).length;
  const pasienWanita = pasienList.filter(
    (p) => p.jenisKelamin === 'Perempuan'
  ).length;
  const totalPasien = pasienList.length;
  const priaPct =
    totalPasien > 0 ? Math.round((pasienPria / totalPasien) * 100) : 0;
  const wanitaPct = totalPasien > 0 ? 100 - priaPct : 0;

  const recentInpatients = [...rawatInapList]
    .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk))
    .slice(0, 5);

  const getPasienNama = (item: RawatInap) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    return found ? found.nama : item.pasienNamaFallback || 'Pasien tidak ditemukan';
  };

  const getKamarNama = (item: RawatInap) => {
    const found = kamarList.find((k) => k.id === item.kamarId);
    return found ? found.namaKamar : item.kamarNamaFallback || 'Kamar tidak ditemukan';
  };

  const totalRawatInap = rawatInapList.length;
  const aktifPct =
    totalRawatInap > 0
      ? Math.round((activeInpatients.length / totalRawatInap) * 100)
      : 0;
  const keluarPct = totalRawatInap > 0 ? 100 - aktifPct : 0;

  return (
    <div className="space-y-6">
      {/* Banner Sambutan Ringkas & Judul Resmi Dashboard */}
      <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-[#ECFDF5] via-[#F4FCF7] to-[#EFF8FF] px-6 py-6 text-slate-900 shadow-[0_6px_22px_-10px_rgba(16,185,129,0.22)]">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-emerald-200/35"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-24 -bottom-14 h-36 w-36 rounded-full bg-sky-200/30"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-bold tracking-wide text-emerald-800 sm:text-base">
              UPTD PUSKESMAS PASI MALI
            </p>
            <h2 className="mt-1.5 text-2xl font-bold leading-tight text-[#0F2942] sm:text-3xl lg:text-[32px] text-balance">
              Sistem Informasi Pengelolaan Data Pasien Rawat Inap
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
              Selamat datang, <span className="font-bold text-emerald-800">{petugasNama}</span>. Pantau jumlah pasien, ketersediaan kamar dan tempat tidur, serta pencatatan rawat inap terbaru.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('pasien')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F2942] hover:bg-emerald-50 transition-colors whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              <span>Data Pasien</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rawat-inap')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Catat Rawat Inap</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Kartu Statistik Utama */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('pasien')}
          className="group rounded-2xl border border-emerald-200/80 bg-white p-5 text-left shadow-[0_2px_10px_-3px_rgba(16,185,129,0.08)] hover:border-emerald-400 hover:bg-[#F9FDFB] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-600">
              Jumlah Pasien
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0F2942] tabular-nums">
            {pasienList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {pasienPria} Laki-laki · {pasienWanita} Perempuan
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('kamar')}
          className="group rounded-2xl border border-emerald-200/80 bg-white p-5 text-left shadow-[0_2px_10px_-3px_rgba(16,185,129,0.08)] hover:border-sky-300 hover:bg-[#F9FCFF] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-600">
              Jumlah Kamar
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7] group-hover:bg-[#0284C7] group-hover:text-white transition-colors">
              <BedDouble className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0F2942] tabular-nums">
            {kamarList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Total {totalBed} tempat tidur
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('kamar')}
          className="group rounded-2xl border border-emerald-200/90 bg-[#F4FCF7] p-5 text-left shadow-[0_2px_10px_-3px_rgba(16,185,129,0.1)] hover:border-emerald-400 hover:bg-emerald-50 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-emerald-900">
              Tempat Tidur Tersedia
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-700 tabular-nums">
            {bedTersedia}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            Dari {totalBed} bed · {bedTerisi} terisi
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rawat-inap')}
          className="group rounded-2xl border border-emerald-200/80 bg-white p-5 text-left shadow-[0_2px_10px_-3px_rgba(16,185,129,0.08)] hover:border-emerald-400 hover:bg-[#F9FDFB] transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-600">
              Pasien Rawat Inap
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <ClipboardList className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0F2942] tabular-nums">
            {activeInpatients.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Masih dirawat · {rawatInapList.length} total riwayat
          </p>
        </button>
      </div>

      {/* Visualisasi Data Kamar & Distribusi Pasien */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Grafik Ketersediaan Kamar & Bed */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2942]">
                Okupansi Tempat Tidur Kamar
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbandingan tempat tidur terisi dan tersedia
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-red-500" aria-hidden="true" />
                <span>Terisi</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                <span>Tersedia</span>
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {kamarList.map((kamar) => {
              const terisi = activeInpatients.filter(
                (ri) => ri.kamarId === kamar.id
              ).length;
              const tersedia = Math.max(0, kamar.jumlahBed - terisi);
              const terisiPct =
                kamar.jumlahBed > 0
                  ? Math.min(100, Math.round((terisi / kamar.jumlahBed) * 100))
                  : 0;
              const tersediaPct = 100 - terisiPct;

              return (
                <div key={kamar.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F2942]">
                      {kamar.namaKamar}
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      <span className="font-semibold text-red-600">{terisi} terisi</span>
                      {' · '}
                      <span className="font-semibold text-emerald-700">{tersedia} tersedia</span>
                      {' '}({kamar.jumlahBed} bed)
                    </span>
                  </div>
                  <div className="flex h-3 w-full overflow-hidden rounded-full bg-emerald-50">
                    {terisiPct > 0 && (
                      <div
                        className="h-full bg-red-500 transition-all duration-300"
                        style={{ width: `${terisiPct}%` }}
                      />
                    )}
                    {tersediaPct > 0 && (
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${tersediaPct}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Grafik Ringkasan Pasien & Status Rawat Inap */}
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
          <div>
            <h3 className="text-sm font-bold text-[#0F2942]">
              Proporsi Pasien &amp; Status Rawat Inap
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Distribusi jenis kelamin pasien terdaftar dan status perawatan
            </p>
          </div>

          <div className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F2942]">
                  Pasien Terdaftar
                </span>
                <span className="text-slate-600 tabular-nums">
                  <span className="font-semibold text-emerald-700">{pasienPria} Pria ({priaPct}%)</span>
                  {' · '}
                  <span className="font-semibold text-[#0284C7]">{pasienWanita} Wanita ({wanitaPct}%)</span>
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {priaPct > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${priaPct}%` }}
                  />
                )}
                {wanitaPct > 0 && (
                  <div
                    className="h-full bg-[#0284C7] transition-all duration-300"
                    style={{ width: `${wanitaPct}%` }}
                  />
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0F2942]">
                  Riwayat Rawat Inap
                </span>
                <span className="text-slate-600 tabular-nums">
                  <span className="font-semibold text-[#0284C7]">
                    {activeInpatients.length} Masih Dirawat ({aktifPct}%)
                  </span>
                  {' · '}
                  <span className="font-semibold text-emerald-700">
                    {dischargedCount} Sudah Keluar ({keluarPct}%)
                  </span>
                </span>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {aktifPct > 0 && (
                  <div
                    className="h-full bg-[#0284C7] transition-all duration-300"
                    style={{ width: `${aktifPct}%` }}
                  />
                )}
                {keluarPct > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${keluarPct}%` }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Data Rawat Inap Terbaru */}
      <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-[#0F2942]">
              Data Rawat Inap Terbaru
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Menampilkan {recentInpatients.length} pencatatan rawat inap paling baru
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rawat-inap')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F2FBF6] px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/80 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentInpatients.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada data rawat inap.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tambahkan catatan rawat inap melalui menu Data Rawat Inap.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('rawat-inap')}
              className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              Catat Rawat Inap
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                  <th className="px-5 py-3.5">Nama Pasien</th>
                  <th className="px-5 py-3.5">Kamar</th>
                  <th className="px-5 py-3.5">Tempat Tidur</th>
                  <th className="px-5 py-3.5">Tanggal Masuk</th>
                  <th className="px-5 py-3.5">Tanggal Keluar</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100/70">
                {recentInpatients.map((item) => {
                  const dirawat = isSedangDirawat(item.tanggalKeluar);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-emerald-50/50 transition-colors"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {getPasienNama(item)}
                      </td>
                      <td className="px-5 py-4 text-slate-700 whitespace-nowrap">
                        {getKamarNama(item)}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs font-medium text-emerald-800 tabular-nums whitespace-nowrap">
                        Bed {item.nomorBed}
                      </td>
                      <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalId(item.tanggalMasuk)}
                      </td>
                      <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {dirawat ? '-' : formatTanggalId(item.tanggalKeluar)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            dirawat ? 'text-[#0284C7]' : 'text-emerald-700'
                          }`}
                        >
                          {dirawat ? 'Masih Dirawat' : 'Sudah Keluar'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
