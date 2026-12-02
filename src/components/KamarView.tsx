import React, { useState } from 'react';
import { BedDouble, Minus, Pencil, Plus, X } from 'lucide-react';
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
        <h2 className="text-xl font-bold text-[#0B2545] sm:text-2xl">
          Data Kamar &amp; Bed
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Kelola jumlah bed pada Kamar Pria dan Kamar Wanita serta pantau ketersediaan bed secara langsung.
        </p>
      </div>

      {/* Ringkasan Keseluruhan Bed */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
          <p className="text-xs font-medium text-slate-500">Total Seluruh Bed</p>
          <p className="mt-1.5 text-2xl font-bold text-[#0B2545] tabular-nums">
            {totalBedAll} Bed
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
          <p className="text-xs font-medium text-slate-500">Bed Terisi</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700 tabular-nums">
            {totalTerisiAll} Bed
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_1px_3px_rgba(11,37,69,0.04)]">
          <p className="text-xs font-medium text-slate-500">Bed Tersedia</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700 tabular-nums">
            {totalTersediaAll} Bed
          </p>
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
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(11,37,69,0.04)]"
            >
              {/* Header Kamar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/50 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B2545] text-sky-200">
                    <BedDouble className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#0B2545]">
                      {kamar.namaKamar}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Khusus pasien {kamar.untukJenisKelamin.toLowerCase()}
                    </p>
                  </div>
                </div>

                {/* Kontrol Pengaturan Jumlah Bed */}
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() => handleQuickAdjust(kamar, -1)}
                      className="rounded-l-xl p-2 text-slate-700 hover:bg-slate-100 transition-colors"
                      aria-label={`Kurangi jumlah bed ${kamar.namaKamar}`}
                      title="Kurangi 1 bed"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 text-xs font-semibold text-[#0B2545] tabular-nums whitespace-nowrap">
                      {kamar.jumlahBed} Bed
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuickAdjust(kamar, 1)}
                      className="rounded-r-xl p-2 text-slate-700 hover:bg-slate-100 transition-colors"
                      aria-label={`Tambah jumlah bed ${kamar.namaKamar}`}
                      title="Tambah 1 bed"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(kamar)}
                    className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-[#0B2545] hover:bg-sky-100 transition-colors whitespace-nowrap"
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
              <div className="border-b border-slate-200/80 px-5 py-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                    <p className="text-xs text-slate-500">Jumlah Bed</p>
                    <p className="mt-0.5 text-base font-bold text-[#0B2545] tabular-nums">
                      {kamar.jumlahBed}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-50/60 px-3 py-2.5">
                    <p className="text-xs text-slate-600">Terisi</p>
                    <p className="mt-0.5 text-base font-bold text-amber-700 tabular-nums">
                      {terisi}
                    </p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/60 px-3 py-2.5">
                    <p className="text-xs text-slate-600">Tersedia</p>
                    <p className="mt-0.5 text-base font-bold text-emerald-700 tabular-nums">
                      {tersedia}
                    </p>
                  </div>
                </div>
                <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#0284C7] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Daftar Status Setiap Bed */}
              <div className="p-5">
                <p className="mb-3 text-xs font-semibold text-slate-600">
                  Daftar Bed {kamar.namaKamar}
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {bedNumbers.map((bedNo) => {
                    const occupant = getOccupantName(kamar.id, bedNo);
                    const isOccupied = Boolean(occupant);

                    return (
                      <div
                        key={bedNo}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 transition-colors ${
                          isOccupied
                            ? 'border-amber-200/90 bg-amber-50/45'
                            : 'border-sky-200/80 bg-sky-50/35'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0B2545] tabular-nums">
                            Bed {bedNo}
                          </p>
                          <p className="truncate text-xs text-slate-600">
                            {isOccupied ? occupant : 'Kosong'}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap ${
                            isOccupied ? 'text-amber-700' : 'text-emerald-700'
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="atur-bed-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3
                id="atur-bed-modal-title"
                className="text-base font-bold text-[#0B2545]"
              >
                Atur Jumlah Bed — {editingKamar.namaKamar}
              </h3>
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitEdit} className="space-y-4 p-6">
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
                  Jumlah Bed
                </label>
                <input
                  id="jumlahBedInput"
                  type="number"
                  min={1}
                  max={50}
                  required
                  value={bedCountInput}
                  onChange={(e) => setBedCountInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Saat ini ada {getActiveAdmissionsForRoom(editingKamar.id).length} bed terisi di kamar ini.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0B2545] px-4 py-2 text-sm font-semibold text-white hover:bg-[#133A6B] transition-colors"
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
