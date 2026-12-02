import React from 'react';
import {
  ArrowRight,
  BedDouble,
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

  const totalBed = kamarList.reduce((sum, k) => sum + k.jumlahBed, 0);
  const bedTerisi = activeInpatients.length;
  const bedTersedia = Math.max(0, totalBed - bedTerisi);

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

  return (
    <div className="space-y-6">
      {/* Banner Sambutan Ringkas */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0B2545] via-[#10325E] to-[#174682] px-6 py-6 text-white shadow-[0_6px_20px_-8px_rgba(11,37,69,0.35)]">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-sky-400/10"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-sky-200/90">
              Selamat datang, {petugasNama}
            </p>
            <h2 className="mt-1 text-xl font-bold leading-snug text-white sm:text-2xl text-balance">
              Ringkasan Pelayanan Puskesmas Pasi Mali
            </h2>
            <p className="mt-1.5 text-sm text-sky-100/85">
              Pantau jumlah pasien, ketersediaan bed Kamar Pria dan Kamar Wanita, serta catatan rawat inap terbaru.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('pasien')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/18 transition-colors whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Data Pasien</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('rawat-inap')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2.5 text-xs font-bold text-[#0B2545] hover:bg-sky-300 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Catat Rawat Inap</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Jumlah Pasien
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0B2545]">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0B2545] tabular-nums">
            {pasienList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total pasien terdaftar di sistem
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Jumlah Kamar
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
              <BedDouble className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0B2545] tabular-nums">
            {kamarList.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totalBed} total bed · {bedTersedia} bed tersedia
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">
              Pasien Rawat Inap
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0B2545]">
              <ClipboardList className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-[#0B2545] tabular-nums">
            {activeInpatients.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Masih dirawat · {rawatInapList.length} total riwayat
          </p>
        </div>
      </div>

      {/* Ketersediaan Bed Per Kamar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {kamarList.map((kamar) => {
          const terisi = activeInpatients.filter(
            (ri) => ri.kamarId === kamar.id
          ).length;
          const tersedia = Math.max(0, kamar.jumlahBed - terisi);
          const pct =
            kamar.jumlahBed > 0
              ? Math.min(100, Math.round((terisi / kamar.jumlahBed) * 100))
              : 0;

          return (
            <div
              key={kamar.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(11,37,69,0.04)]"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#0B2545]">
                    {kamar.namaKamar}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                    {terisi} terisi · {tersedia} tersedia dari {kamar.jumlahBed} tempat tidur
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('kamar')}
                  className="text-xs font-semibold text-[#0284C7] hover:text-[#0B2545] transition-colors whitespace-nowrap"
                >
                  Lihat Kamar
                </button>
              </div>
              <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Data Rawat Inap Terbaru */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-[#0B2545]">
              Data Rawat Inap Terbaru
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Menampilkan {recentInpatients.length} pencatatan rawat inap paling baru
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rawat-inap')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-[#0B2545] hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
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
              Tambahkan catatan rawat inap melalui menu Rawat Inap.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('rawat-inap')}
              className="mt-4 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-semibold text-white hover:bg-[#133A6B] transition-colors"
            >
              Catat Rawat Inap
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3.5">Nama Pasien</th>
                  <th className="px-5 py-3.5">Kamar</th>
                  <th className="px-5 py-3.5">Tempat Tidur</th>
                  <th className="px-5 py-3.5">Tanggal Masuk</th>
                  <th className="px-5 py-3.5">Tanggal Keluar</th>
                  <th className="px-5 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {recentInpatients.map((item) => {
                  const dirawat = isSedangDirawat(item.tanggalKeluar);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-sky-50/50 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {getPasienNama(item)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 whitespace-nowrap">
                        {getKamarNama(item)}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#0B2545] tabular-nums whitespace-nowrap">
                        Bed {item.nomorBed}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalId(item.tanggalMasuk)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 tabular-nums whitespace-nowrap">
                        {dirawat ? '-' : formatTanggalId(item.tanggalKeluar)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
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
