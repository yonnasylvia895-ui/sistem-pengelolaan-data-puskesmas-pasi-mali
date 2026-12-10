import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Pencil,
  Pill,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Kamar,
  ObatPasien,
  Pasien,
  RawatInap,
  StatusObat,
} from '../types';
import {
  formatTanggalId,
  formatUmur,
  generateId,
  getTodayIso,
  isSedangDirawat,
  maskNik,
  resolveUmurPasien,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface ObatPasienViewProps {
  obatList: ObatPasien[];
  pasienList: Pasien[];
  rawatInapList: RawatInap[];
  kamarList: Kamar[];
  onAddObat: (record: ObatPasien) => void;
  onUpdateObat: (record: ObatPasien) => void;
  onDeleteObat: (id: string) => void;
}

interface ObatFormState {
  pasienId: string;
  rawatInapId: string;
  namaObat: string;
  dosis: string;
  jumlah: string;
  aturanPakai: string;
  waktuPemberian: string;
  tanggalPemberian: string;
  status: StatusObat;
  catatanTambahan: string;
}

type FilterStatusObat = 'semua' | StatusObat;

export function ObatPasienView({
  obatList,
  pasienList,
  rawatInapList,
  kamarList,
  onAddObat,
  onUpdateObat,
  onDeleteObat,
}: ObatPasienViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatusObat>('semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ObatFormState>({
    pasienId: '',
    rawatInapId: '',
    namaObat: '',
    dosis: '',
    jumlah: '',
    aturanPakai: '',
    waktuPemberian: '',
    tanggalPemberian: '',
    status: 'Belum Diberikan',
    catatanTambahan: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ObatPasien | null>(null);
  const [detailTarget, setDetailTarget] = useState<ObatPasien | null>(null);

  const resolvePasien = (item: Pick<ObatPasien, 'pasienId' | 'pasienNamaFallback' | 'pasienNikFallback'>) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    return {
      nama: found ? found.nama : item.pasienNamaFallback || 'Pasien tidak ditemukan',
      nik: found?.nik || item.pasienNikFallback || '',
      umur: resolveUmurPasien(found),
    };
  };

  const resolveKamarNama = (rawatInap?: RawatInap, fallbackKamar?: string) => {
    if (!rawatInap) return fallbackKamar || 'Kamar tidak ditemukan';
    const found = kamarList.find((k) => k.id === rawatInap.kamarId);
    return found
      ? found.namaKamar
      : rawatInap.kamarNamaFallback || fallbackKamar || 'Kamar tidak ditemukan';
  };

  const resolveKunjunganInfo = (item: ObatPasien) => {
    const found = rawatInapList.find((ri) => ri.id === item.rawatInapId);
    if (!found) {
      return {
        kamar: item.kamarNamaFallback || 'Kamar tidak ditemukan',
        nomorBed: item.nomorBedFallback,
        tanggalMasuk: item.tanggalMasukFallback || '',
        tanggalKeluar: '',
        aktif: false,
        found: false,
      };
    }
    return {
      kamar: resolveKamarNama(found, item.kamarNamaFallback),
      nomorBed: found.nomorBed,
      tanggalMasuk: found.tanggalMasuk,
      tanggalKeluar: found.tanggalKeluar,
      aktif: isSedangDirawat(found.tanggalKeluar),
      found: true,
    };
  };

  const getVisitsForPatient = (pasienId: string): RawatInap[] => {
    return [...rawatInapList]
      .filter((ri) => ri.pasienId === pasienId)
      .sort((a, b) => {
        const aAktif = isSedangDirawat(a.tanggalKeluar) ? 1 : 0;
        const bAktif = isSedangDirawat(b.tanggalKeluar) ? 1 : 0;
        if (aAktif !== bAktif) return bAktif - aAktif;
        return b.tanggalMasuk.localeCompare(a.tanggalMasuk);
      });
  };

  const belumDiberikanCount = useMemo(
    () => obatList.filter((o) => o.status === 'Belum Diberikan').length,
    [obatList]
  );
  const sudahDiberikanCount = useMemo(
    () => obatList.filter((o) => o.status === 'Sudah Diberikan').length,
    [obatList]
  );

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return [...obatList]
      .filter((item) => {
        if (statusFilter !== 'semua' && item.status !== statusFilter) {
          return false;
        }
        if (!q) return true;
        const pasien = resolvePasien(item);
        const kunjungan = resolveKunjunganInfo(item);
        const rawNik = pasien.nik.replace(/\D/g, '');
        return (
          pasien.nama.toLowerCase().includes(q) ||
          item.namaObat.toLowerCase().includes(q) ||
          item.dosis.toLowerCase().includes(q) ||
          kunjungan.kamar.toLowerCase().includes(q) ||
          (pasien.nik && pasien.nik.toLowerCase().includes(q)) ||
          (qDigits.length > 0 && rawNik.includes(qDigits)) ||
          maskNik(pasien.nik).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.tanggalPemberian.localeCompare(a.tanggalPemberian));
  }, [obatList, pasienList, rawatInapList, kamarList, searchQuery, statusFilter]);

  const detailVisitHistory = useMemo(() => {
    if (!detailTarget) return [];
    return [...obatList]
      .filter((o) => o.pasienId === detailTarget.pasienId)
      .sort((a, b) => b.tanggalPemberian.localeCompare(a.tanggalPemberian));
  }, [detailTarget, obatList]);

  const openAddModal = () => {
    const pasienWithVisit =
      pasienList.find((p) => getVisitsForPatient(p.id).length > 0) ||
      pasienList[0];
    const visits = pasienWithVisit ? getVisitsForPatient(pasienWithVisit.id) : [];
    const defaultVisit = visits[0];

    setEditingId(null);
    setForm({
      pasienId: pasienWithVisit?.id || '',
      rawatInapId: defaultVisit?.id || '',
      namaObat: '',
      dosis: '',
      jumlah: '',
      aturanPakai: '',
      waktuPemberian: '',
      tanggalPemberian: getTodayIso(),
      status: 'Belum Diberikan',
      catatanTambahan: '',
    });
    setErrorMsg('');
    setIsFormOpen(true);
  };

  const openEditModal = (item: ObatPasien) => {
    setEditingId(item.id);
    setForm({
      pasienId: item.pasienId,
      rawatInapId: item.rawatInapId,
      namaObat: item.namaObat,
      dosis: item.dosis,
      jumlah: item.jumlah,
      aturanPakai: item.aturanPakai,
      waktuPemberian: item.waktuPemberian,
      tanggalPemberian: item.tanggalPemberian,
      status: item.status,
      catatanTambahan: item.catatanTambahan || '',
    });
    setErrorMsg('');
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setErrorMsg('');
  };

  const handlePasienChange = (newPasienId: string) => {
    const visits = getVisitsForPatient(newPasienId);
    setForm((prev) => ({
      ...prev,
      pasienId: newPasienId,
      rawatInapId: visits[0]?.id || '',
    }));
    setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const namaObat = form.namaObat.trim();
    const dosis = form.dosis.trim();
    const jumlah = form.jumlah.trim();
    const aturanPakai = form.aturanPakai.trim();
    const waktuPemberian = form.waktuPemberian.trim();
    const tanggalPemberian = form.tanggalPemberian.trim();
    const catatanTambahan = form.catatanTambahan.trim();

    if (!form.pasienId) {
      setErrorMsg('Pilih nama pasien terlebih dahulu.');
      return;
    }

    if (!form.rawatInapId) {
      setErrorMsg(
        'Pilih data kunjungan rawat inap pasien. Jika belum ada, catat terlebih dahulu di menu Data Rawat Inap.'
      );
      return;
    }

    if (
      !namaObat ||
      !dosis ||
      !jumlah ||
      !aturanPakai ||
      !waktuPemberian ||
      !tanggalPemberian
    ) {
      setErrorMsg(
        'Nama obat, dosis sesuai resep dokter, jumlah obat, aturan pemakaian, waktu pemberian, dan tanggal pemberian wajib diisi.'
      );
      return;
    }

    const pasien = pasienList.find((p) => p.id === form.pasienId);
    const kunjungan = rawatInapList.find((ri) => ri.id === form.rawatInapId);
    const kamarNama = resolveKamarNama(kunjungan);

    const payload: ObatPasien = {
      id: editingId || generateId('obt'),
      pasienId: form.pasienId,
      rawatInapId: form.rawatInapId,
      namaObat,
      dosis,
      jumlah,
      aturanPakai,
      waktuPemberian,
      tanggalPemberian,
      status: form.status,
      catatanTambahan,
      pasienNamaFallback: pasien?.nama || '',
      pasienNikFallback: pasien?.nik || '',
      kamarNamaFallback: kamarNama,
      nomorBedFallback: kunjungan?.nomorBed,
      tanggalMasukFallback: kunjungan?.tanggalMasuk || '',
    };

    if (editingId) {
      onUpdateObat(payload);
    } else {
      onAddObat(payload);
    }

    closeFormModal();
  };

  const handleToggleStatus = (item: ObatPasien) => {
    const nextStatus: StatusObat =
      item.status === 'Belum Diberikan'
        ? 'Sudah Diberikan'
        : 'Belum Diberikan';
    const updated: ObatPasien = {
      ...item,
      status: nextStatus,
    };
    onUpdateObat(updated);
    if (detailTarget && detailTarget.id === item.id) {
      setDetailTarget(updated);
    }
  };

  const selectedPasienObj = pasienList.find((p) => p.id === form.pasienId);
  const availableVisits = form.pasienId ? getVisitsForPatient(form.pasienId) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F2942] sm:text-2xl">
            Obat Pasien
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Catat dan pantau pemberian obat pasien rawat inap sesuai resep dokter.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Catat Obat Pasien</span>
        </button>
      </div>

      {/* Ringkasan Status Obat */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.08)]">
          <div>
            <p className="text-xs font-semibold text-slate-500">Total Catatan Obat</p>
            <p className="mt-1 text-2xl font-bold text-[#0F2942] tabular-nums">
              {obatList.length}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Pill className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_-3px_rgba(217,119,6,0.06)]">
          <div>
            <p className="text-xs font-semibold text-slate-500">Belum Diberikan</p>
            <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
              {belumDiberikanCount}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-emerald-200/90 bg-[#F4FCF7] px-5 py-4 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.1)]">
          <div>
            <p className="text-xs font-semibold text-emerald-900">Sudah Diberikan</p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {sudahDiberikanCount}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Pencarian, Filter Status & Tabel Obat Pasien */}
      <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama pasien atau nama obat..."
                aria-label="Cari catatan obat pasien"
                className="w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-emerald-200/70 bg-[#F2FBF6] p-1">
              <button
                type="button"
                onClick={() => setStatusFilter('semua')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === 'semua'
                    ? 'bg-white text-[#0F2942] shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('Belum Diberikan')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === 'Belum Diberikan'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                Belum Diberikan
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('Sudah Diberikan')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === 'Sudah Diberikan'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                Sudah Diberikan
              </button>
            </div>
          </div>

          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Menampilkan {filteredList.length} dari {obatList.length} catatan obat
          </p>
        </div>

        {filteredList.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {searchQuery.trim() || statusFilter !== 'semua'
                ? 'Tidak ada catatan obat pasien yang sesuai dengan pencarian atau filter.'
                : 'Belum ada catatan obat pasien.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {searchQuery.trim() || statusFilter !== 'semua'
                ? 'Ubah kata kunci pencarian atau pilih filter status lainnya.'
                : 'Klik tombol Catat Obat Pasien untuk memasukkan resep obat dari dokter.'}
            </p>
            {searchQuery.trim() || statusFilter !== 'semua' ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('semua');
                }}
                className="mt-4 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50 transition-colors"
              >
                Reset Pencarian
              </button>
            ) : (
              <button
                type="button"
                onClick={openAddModal}
                className="mt-4 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                Catat Obat Pasien
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                  <th className="px-5 py-3.5">Pasien &amp; NIK</th>
                  <th className="px-5 py-3.5">Kunjungan Rawat Inap</th>
                  <th className="px-5 py-3.5">Nama Obat &amp; Dosis</th>
                  <th className="px-5 py-3.5">Aturan &amp; Waktu</th>
                  <th className="px-5 py-3.5">Tanggal</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100/70">
                {filteredList.map((item) => {
                  const pasien = resolvePasien(item);
                  const kunjungan = resolveKunjunganInfo(item);
                  const isGiven = item.status === 'Sudah Diberikan';

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-emerald-50/50 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {pasien.nama}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                          {maskNik(pasien.nik)}
                        </p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-slate-800 font-medium">
                          {kunjungan.kamar}
                          {kunjungan.nomorBed ? ` · Bed ${kunjungan.nomorBed}` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {kunjungan.tanggalMasuk
                            ? `Masuk ${formatTanggalId(kunjungan.tanggalMasuk)}`
                            : 'Kunjungan rawat inap'}
                        </p>
                      </td>
                      <td className="px-5 py-4 max-w-xs">
                        <p className="font-semibold text-[#0F2942]">
                          {item.namaObat}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                          Dosis: {item.dosis} · Jumlah: {item.jumlah}
                        </p>
                      </td>
                      <td className="px-5 py-4 max-w-xs">
                        <p className="text-slate-800">{item.aturanPakai}</p>
                        <p className="mt-0.5 text-xs text-emerald-800 tabular-nums">
                          Waktu: {item.waktuPemberian}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalId(item.tanggalPemberian)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            isGiven ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F2FBF6] px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
                            aria-label={`Lihat detail obat ${item.namaObat}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                            aria-label={`Edit obat ${item.namaObat}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                            aria-label={`Hapus obat ${item.namaObat}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form Tambah / Edit Obat Pasien */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="obat-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="obat-modal-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  {editingId ? 'Edit Catatan Obat Pasien' : 'Catat Obat Pasien'}
                </h3>
                <p className="text-xs text-slate-600">
                  Isi seluruh detail obat secara tepat mengikuti resep dokter yang berlaku.
                </p>
              </div>
              <button
                type="button"
                onClick={closeFormModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100/70 hover:text-emerald-800 transition-colors"
                aria-label="Tutup form obat"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="obatPasienSelect"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Nama Pasien
                  </label>
                  <select
                    id="obatPasienSelect"
                    required
                    value={form.pasienId}
                    onChange={(e) => handlePasienChange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">-- Pilih Pasien --</option>
                    {pasienList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="obatNikReadonly"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    NIK Pasien
                  </label>
                  <input
                    id="obatNikReadonly"
                    type="text"
                    readOnly
                    value={
                      selectedPasienObj?.nik
                        ? maskNik(selectedPasienObj.nik)
                        : '-'
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-[#F4FBF7] px-3.5 py-2.5 font-mono text-sm text-slate-700 tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="obatKunjunganSelect"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Data Kunjungan / Rawat Inap
                </label>
                <select
                  id="obatKunjunganSelect"
                  required
                  value={form.rawatInapId}
                  onChange={(e) =>
                    setForm({ ...form, rawatInapId: e.target.value })
                  }
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="">-- Pilih Kunjungan Rawat Inap --</option>
                  {availableVisits.map((visit) => {
                    const aktif = isSedangDirawat(visit.tanggalKeluar);
                    const kamarNama = resolveKamarNama(visit);
                    return (
                      <option key={visit.id} value={visit.id}>
                        Masuk {formatTanggalId(visit.tanggalMasuk)} · {kamarNama}{' '}
                        (Bed {visit.nomorBed}) —{' '}
                        {aktif
                          ? 'Masih Dirawat'
                          : `Keluar ${formatTanggalId(visit.tanggalKeluar)}`}
                      </option>
                    );
                  })}
                </select>
                {form.pasienId && availableVisits.length === 0 && (
                  <p className="mt-1.5 text-xs font-medium text-amber-700">
                    Pasien ini belum memiliki data kunjungan rawat inap. Tambahkan kunjungan terlebih dahulu di menu Data Rawat Inap.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="obatNama"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Nama Obat (Sesuai Resep Dokter)
                  </label>
                  <input
                    id="obatNama"
                    type="text"
                    required
                    value={form.namaObat}
                    onChange={(e) =>
                      setForm({ ...form, namaObat: e.target.value })
                    }
                    placeholder="Masukkan nama obat dari resep dokter"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="obatDosis"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Dosis Obat (Sesuai Resep Dokter)
                  </label>
                  <input
                    id="obatDosis"
                    type="text"
                    required
                    value={form.dosis}
                    onChange={(e) =>
                      setForm({ ...form, dosis: e.target.value })
                    }
                    placeholder="Masukkan dosis persis sesuai resep dokter"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="obatJumlah"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Jumlah Obat
                  </label>
                  <input
                    id="obatJumlah"
                    type="text"
                    required
                    value={form.jumlah}
                    onChange={(e) =>
                      setForm({ ...form, jumlah: e.target.value })
                    }
                    placeholder="Contoh: 10 tablet / 1 botol"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="obatAturanPakai"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Aturan Pemakaian / Frekuensi Pemberian
                  </label>
                  <input
                    id="obatAturanPakai"
                    type="text"
                    required
                    value={form.aturanPakai}
                    onChange={(e) =>
                      setForm({ ...form, aturanPakai: e.target.value })
                    }
                    placeholder="Contoh: 3 kali sehari sesudah makan"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="obatWaktuPemberian"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Waktu Pemberian Obat
                  </label>
                  <input
                    id="obatWaktuPemberian"
                    type="text"
                    required
                    value={form.waktuPemberian}
                    onChange={(e) =>
                      setForm({ ...form, waktuPemberian: e.target.value })
                    }
                    placeholder="Contoh: 08:00, 14:00, 20:00"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="obatTanggalPemberian"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tanggal Pemberian
                  </label>
                  <input
                    id="obatTanggalPemberian"
                    type="date"
                    required
                    value={form.tanggalPemberian}
                    onChange={(e) =>
                      setForm({ ...form, tanggalPemberian: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="obatStatus"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Status Pemberian
                  </label>
                  <select
                    id="obatStatus"
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as StatusObat,
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Belum Diberikan">Belum Diberikan</option>
                    <option value="Sudah Diberikan">Sudah Diberikan</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="obatCatatan"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="obatCatatan"
                  rows={2}
                  value={form.catatanTambahan}
                  onChange={(e) =>
                    setForm({ ...form, catatanTambahan: e.target.value })
                  }
                  placeholder="Catatan instruksi dokter, pengawasan alergi, atau keterangan pemberian"
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-emerald-100 pt-4">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Catatan Obat'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Obat Pasien */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="obat-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="obat-detail-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  Detail Catatan Obat Pasien
                </h3>
                <p className="text-xs text-slate-600">
                  {resolvePasien(detailTarget).nama} ·{' '}
                  {maskNik(resolvePasien(detailTarget).nik)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100/70 hover:text-emerald-800 transition-colors"
                aria-label="Tutup detail obat"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Nama Pasien</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {resolvePasien(detailTarget).nama}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    NIK (Disamarkan)
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    {maskNik(resolvePasien(detailTarget).nik)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Umur</p>
                  <p className="mt-1 font-semibold text-emerald-800 tabular-nums">
                    {formatUmur(resolvePasien(detailTarget).umur)}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium text-slate-500">
                    Kunjungan Rawat Inap
                  </p>
                  <p className="mt-1 font-medium text-slate-800 tabular-nums">
                    {(() => {
                      const info = resolveKunjunganInfo(detailTarget);
                      return `${info.kamar}${
                        info.nomorBed ? ` · Bed ${info.nomorBed}` : ''
                      }${
                        info.tanggalMasuk
                          ? ` (Masuk ${formatTanggalId(info.tanggalMasuk)})`
                          : ''
                      }`;
                    })()}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Status Obat</p>
                  <p
                    className={`mt-1 font-semibold ${
                      detailTarget.status === 'Sudah Diberikan'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {detailTarget.status}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-xl border border-emerald-100 bg-[#F4FBF7] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Nama Obat (Resep Dokter)
                  </p>
                  <p className="mt-1 font-bold text-[#0F2942]">
                    {detailTarget.namaObat}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Dosis Obat (Resep Dokter)
                  </p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {detailTarget.dosis}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Jumlah Obat</p>
                  <p className="mt-1 font-medium text-slate-800 tabular-nums">
                    {detailTarget.jumlah}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Aturan Pemakaian
                  </p>
                  <p className="mt-1 text-slate-800">{detailTarget.aturanPakai}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Waktu Pemberian
                  </p>
                  <p className="mt-1 font-medium text-emerald-800 tabular-nums">
                    {detailTarget.waktuPemberian}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Tanggal Pemberian
                  </p>
                  <p className="mt-1 text-slate-800 tabular-nums">
                    {formatTanggalId(detailTarget.tanggalPemberian)}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-500">
                  Catatan Tambahan
                </p>
                <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                  {detailTarget.catatanTambahan?.trim() || '-'}
                </p>
              </div>

              {detailVisitHistory.length > 1 && (
                <div className="border-t border-emerald-100 pt-4">
                  <p className="text-xs font-bold text-[#0F2942]">
                    Riwayat Obat Pasien Ini ({detailVisitHistory.length} Catatan)
                  </p>
                  <div className="mt-3 divide-y divide-emerald-100 rounded-xl border border-emerald-200/80">
                    {detailVisitHistory.map((item) => {
                      const isCurrent = item.id === detailTarget.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDetailTarget(item)}
                          className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors ${
                            isCurrent
                              ? 'bg-[#ECFDF5]'
                              : 'bg-white hover:bg-emerald-50/50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F2942] tabular-nums">
                              {item.namaObat} · {item.dosis} ({item.jumlah})
                            </p>
                            <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                              {formatTanggalId(item.tanggalPemberian)} ·{' '}
                              {item.waktuPemberian} · {item.status}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-emerald-700">
                            {isCurrent ? 'Sedang Dibuka' : 'Lihat'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-100 pt-4">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(detailTarget)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    detailTarget.status === 'Belum Diberikan'
                      ? 'border-emerald-300 bg-[#F2FBF6] text-emerald-800 hover:bg-emerald-100'
                      : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {detailTarget.status === 'Belum Diberikan'
                      ? 'Tandai Sudah Diberikan'
                      : 'Tandai Belum Diberikan'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      openEditModal(target);
                    }}
                    className="rounded-xl border border-emerald-200 bg-[#F2FBF6] px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                  >
                    Edit Catatan
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTarget(null)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Catatan Obat Pasien"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus catatan obat "${deleteTarget.namaObat}" untuk pasien "${resolvePasien(deleteTarget).nama}"?`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteObat(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
