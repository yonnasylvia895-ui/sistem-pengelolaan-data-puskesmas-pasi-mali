import React, { useState } from 'react';
import {
  BedDouble,
  CheckCircle2,
  Minus,
  Pencil,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { Kamar, Pasien, RawatInap } from '../types';
import { isSedangDirawat } from '../utils/format';

interface KamarViewProps {
  kamarList: Kamar[];
  pasienList: Pasien[];
  rawatInapList: RawatInap[];
  onUpdateKamar: (kamar: Kamar) => void;
}

export function KamarView({
  kamarList,
  pasienList,
  rawatInapList,
  onUpdateKamar,
}: KamarViewProps) {
  const [editingKamar, setEditingKamar] = useState<Kamar | null>(null);
  const [bedCountInput, setBedCountInput] = useState('4');
  const [errorMsg, setErrorMsg] = useState('');
  const [inlineNotice, setInlineNotice] = useState<{
    kamarId: string;
    message: string;
  } | null>(null);

  const getActiveAdmissionsForRoom = (kamarId: string) => {
    return rawatInapList.filter(
      (ri) => ri.kamarId === kamarId && isSedangDirawat(ri.tanggalKeluar)
    );
  };

  const getHighestOccupiedBed = (kamarId: string): number => {
    const active = getActiveAdmissionsForRoom(kamarId);
    if (active.length === 0) return 0;
    return Math.max(...active.map((ri) => ri.nomorBed));
  };

  const getOccupantName = (kamarId: string, nomorBed: number): string | null => {
    const record = rawatInapList.find(
      (ri) =>
        ri.kamarId === kamarId &&
        ri.nomorBed === nomorBed &&
        isSedangDirawat(ri.tanggalKeluar)
    );
    if (!record) return null;
    const pasien = pasienList.find((p) => p.id === record.pasienId);
    return pasien
      ? pasien.nama
      : record.pasienNamaFallback || 'Pasien tidak ditemukan';
  };

  const totalBedAll = kamarList.reduce((sum, k) => sum + k.jumlahBed, 0);
  const totalTerisiAll = kamarList.reduce(
    (sum, k) => sum + getActiveAdmissionsForRoom(k.id).length,
    0
  );
  const totalTersediaAll = Math.max(0, totalBedAll - totalTerisiAll);

  const handleQuickAdjust = (kamar: Kamar, delta: number) => {
    const nextCount = kamar.jumlahBed + delta;
    if (nextCount < 1) {
      setInlineNotice({
        kamarId: kamar.id,
        message: 'Jumlah bed minimal 1 untuk setiap kamar.',
      });
      return;
    }

    const highestOccupied = getHighestOccupiedBed(kamar.id);
    if (nextCount < highestOccupied) {
      setInlineNotice({
        kamarId: kamar.id,
        message: `Bed ${highestOccupied} masih ditempati pasien. Keluarkan pasien terlebih dahulu sebelum mengurangi jumlah bed.`,
      });
      return;
    }

    setInlineNotice(null);
    onUpdateKamar({
      ...kamar,
      jumlahBed: nextCount,
    });
  };

  const openEditModal = (kamar: Kamar) => {
    setEditingKamar(kamar);
    setBedCountInput(String(kamar.jumlahBed));
    setErrorMsg('');
  };

  const closeEditModal = () => {
    setEditingKamar(null);
    setErrorMsg('');
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKamar) return;

    const parsed = parseInt(bedCountInput, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setErrorMsg('Jumlah bed minimal 1.');
      return;
    }
    if (parsed > 50) {
      setErrorMsg('Jumlah bed maksimal 50 per kamar.');
      return;
    }

    const highestOccupied = getHighestOccupiedBed(editingKamar.id);
    if (parsed < highestOccupied) {
      setErrorMsg(
        `Tidak dapat mengatur menjadi ${parsed} bed karena Bed ${highestOccupied} sedang ditempati pasien.`
      );
      return;
    }

    onUpdateKamar({
      ...editingKamar,
      jumlahBed: parsed,
    });
    setInlineNotice(null);
    closeEditModal();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0F2942] sm:text-2xl">
          Data Kamar &amp; Bed
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Kelola jumlah bed pada Kamar Pria dan Kamar Wanita serta pantau status ketersediaan bed secara langsung.
        </p>
      </div>

      {/* Ringkasan Keseluruhan Bed */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.08)]">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Seluruh Bed</p>
            <p className="mt-1 text-2xl font-bold text-[#0F2942] tabular-nums">
              {totalBedAll} Bed
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
            <BedDouble className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-red-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_-3px_rgba(220,38,38,0.06)]">
          <div>
            <p className="text-xs font-semibold text-slate-500">Bed Terisi</p>
            <p className="mt-1 text-2xl font-bold text-red-700 tabular-nums">
              {totalTerisiAll} Bed
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/90 bg-[#F4FCF7] px-5 py-4 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.1)]">
          <div>
            <p className="text-xs font-semibold text-emerald-900">Bed Tersedia</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {totalTersediaAll} Bed
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Tabel Ringkasan Data Kamar */}
      <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-[#0F2942]">
              Tabel Ringkasan Kamar
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Rekapitulasi kapasitas tempat tidur dan tingkat okupansi setiap kamar
            </p>
          </div>
          <span className="text-xs font-medium text-emerald-800 tabular-nums">
            {kamarList.length} Kamar Aktif
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                <th className="px-5 py-3.5">Nama Kamar</th>
                <th className="px-5 py-3.5">Peruntukan</th>
                <th className="px-5 py-3.5">Jumlah Tempat Tidur</th>
                <th className="px-5 py-3.5">Terisi</th>
                <th className="px-5 py-3.5">Tersedia</th>
                <th className="px-5 py-3.5">Okupansi</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-100/70">
              {kamarList.map((kamar) => {
                const terisi = getActiveAdmissionsForRoom(kamar.id).length;
                const tersedia = Math.max(0, kamar.jumlahBed - terisi);
                const pct =
                  kamar.jumlahBed > 0
                    ? Math.min(100, Math.round((terisi / kamar.jumlahBed) * 100))
                    : 0;

                return (
                  <tr
                    key={kamar.id}
                    className="hover:bg-emerald-50/50 transition-colors"
                  >
                    <td className="px-5 py-4 font-semibold text-[#0F2942] whitespace-nowrap">
                      {kamar.namaKamar}
                    </td>
                    <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                      Pasien {kamar.untukJenisKelamin}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                      {kamar.jumlahBed} Bed
                    </td>
                    <td className="px-5 py-4 font-semibold text-red-700 tabular-nums whitespace-nowrap">
                      {terisi} Terisi
                    </td>
                    <td className="px-5 py-4 font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {tersedia} Tersedia
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-emerald-100">
                          <div
                            className="h-full rounded-full bg-red-500 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(kamar)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F2FBF6] px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Atur Bed</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dua Kamar: Kamar Pria & Kamar Wanita */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {kamarList.map((kamar) => {
          const activeAdmissions = getActiveAdmissionsForRoom(kamar.id);
          const terisi = activeAdmissions.length;
          const tersedia = Math.max(0, kamar.jumlahBed - terisi);
          const pct =
            kamar.jumlahBed > 0
              ? Math.min(100, Math.round((terisi / kamar.jumlahBed) * 100))
              : 0;
          const bedNumbers = Array.from(
            { length: kamar.jumlahBed },
            (_, idx) => idx + 1
          );

          return (
            <div
              key={kamar.id}
              className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]"
            >
              {/* Header Kamar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-[#F4FBF7] px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                    <BedDouble className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#0F2942]">
                      {kamar.namaKamar}
                    </h3>
                    <p className="text-xs text-slate-600">
                      Khusus pasien {kamar.untukJenisKelamin.toLowerCase()}
                    </p>
                  </div>
                </div>

                {/* Kontrol Pengaturan Jumlah Bed */}
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-xl border border-emerald-200 bg-white">
                    <button
                      type="button"
                      onClick={() => handleQuickAdjust(kamar, -1)}
                      className="rounded-l-xl p-2 text-slate-700 hover:bg-emerald-50 transition-colors"
                      aria-label={`Kurangi jumlah bed ${kamar.namaKamar}`}
                      title="Kurangi 1 bed"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 text-xs font-semibold text-[#0F2942] tabular-nums whitespace-nowrap">
                      {kamar.jumlahBed} Bed
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickAdjust(kamar, 1)}
                      className="rounded-r-xl p-2 text-slate-700 hover:bg-emerald-50 transition-colors"
                      aria-label={`Tambah jumlah bed ${kamar.namaKamar}`}
                      title="Tambah 1 bed"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(kamar)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Atur Bed</span>
                  </button>
                </div>
              </div>

              {inlineNotice && inlineNotice.kamarId === kamar.id && (
                <div className="border-b border-red-200 bg-red-50 px-5 py-2.5 text-xs font-medium text-red-700">
                  {inlineNotice.message}
                </div>
              )}

              {/* Info Ringkas Bed Kamar */}
              <div className="border-b border-emerald-100 px-5 py-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                    <p className="text-xs text-slate-500">Jumlah Bed</p>
                    <p className="mt-0.5 text-base font-bold text-[#0F2942] tabular-nums">
                      {kamar.jumlahBed}
                    </p>
                  </div>
                  <div className="rounded-xl bg-red-50/75 px-3 py-2.5">
                    <p className="text-xs text-red-700/80">Terisi</p>
                    <p className="mt-0.5 text-base font-bold text-red-700 tabular-nums">
                      {terisi}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/85 px-3 py-2.5">
                    <p className="text-xs text-emerald-800/80">Tersedia</p>
                    <p className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                      {tersedia}
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
                  <div
                    className="h-full rounded-full bg-red-500 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Daftar Status Setiap Bed */}
              <div className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-600">
                    Daftar Bed {kamar.namaKamar}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    <span className="font-semibold text-red-600">{terisi} Terisi</span>
                    {' · '}
                    <span className="font-semibold text-emerald-700">{tersedia} Tersedia</span>
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {bedNumbers.map((bedNo) => {
                    const occupant = getOccupantName(kamar.id, bedNo);
                    const isOccupied = Boolean(occupant);

                    return (
                      <div
                        key={bedNo}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 transition-colors ${
                          isOccupied
                            ? 'border-red-200/90 bg-red-50/55'
                            : 'border-emerald-200/90 bg-[#F2FBF6]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0F2942] tabular-nums">
                            Bed {bedNo}
                          </p>
                          <p className="truncate text-xs text-slate-600">
                            {isOccupied ? occupant : 'Siap digunakan'}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap ${
                            isOccupied ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {isOccupied ? 'Terisi' : 'Tersedia'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Atur Jumlah Bed */}
      {editingKamar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="atur-bed-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="atur-bed-modal-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  Atur Jumlah Bed
                </h3>
                <p className="text-xs text-slate-600">{editingKamar.namaKamar}</p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100/70 hover:text-emerald-800 transition-colors"
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEdit} className="space-y-5 p-6">
              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              <div>
                <label
                  htmlFor="jumlahBedInput"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Jumlah Tempat Tidur (Bed)
                </label>
                <input
                  id="jumlahBedInput"
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={bedCountInput}
                  onChange={(e) => setBedCountInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-2 text-xs text-slate-500 tabular-nums">
                  Saat ini ada{' '}
                  <span className="font-semibold text-red-700">
                    {getActiveAdmissionsForRoom(editingKamar.id).length} bed terisi
                  </span>{' '}
                  di kamar ini.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-emerald-100 pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
