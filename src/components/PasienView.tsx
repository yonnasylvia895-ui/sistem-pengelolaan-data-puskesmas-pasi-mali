import React, { useMemo, useState } from 'react';
import { AlertCircle, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { JenisKelamin, Pasien, RawatInap } from '../types';
import {
  formatTanggalId,
  formatUmur,
  generateId,
  getTodayIso,
  hitungUmurDariTanggalLahir,
  isSedangDirawat,
  maskNik,
  resolveUmurPasien,
} from '../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface PasienViewProps {
  pasienList: Pasien[];
  rawatInapList: RawatInap[];
  onAddPasien: (pasien: Pasien) => void;
  onUpdatePasien: (pasien: Pasien) => void;
  onDeletePasien: (id: string) => void;
}

interface PasienFormState {
  nik: string;
  nama: string;
  jenisKelamin: JenisKelamin;
  tanggalLahir: string;
  umur: string;
  alamat: string;
  nomorTelepon: string;
}

const EMPTY_FORM: PasienFormState = {
  nik: '',
  nama: '',
  jenisKelamin: 'Laki-laki',
  tanggalLahir: '',
  umur: '',
  alamat: '',
  nomorTelepon: '',
};

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function PasienView({
  pasienList,
  rawatInapList,
  onAddPasien,
  onUpdatePasien,
  onDeletePasien,
}: PasienViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PasienFormState>(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState('');
  const [pageNotice, setPageNotice] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Pasien | null>(null);
  const [detailTarget, setDetailTarget] = useState<Pasien | null>(null);

  const isPasienMasihDirawat = (pasienId: string): boolean => {
    return rawatInapList.some(
      (ri) => ri.pasienId === pasienId && isSedangDirawat(ri.tanggalKeluar)
    );
  };

  const filteredPasien = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    if (!q) return pasienList;
    return pasienList.filter((p) => {
      const umurVal = resolveUmurPasien(p);
      const umurStr = umurVal !== undefined ? `${umurVal} tahun` : '';
      return (
        p.nama.toLowerCase().includes(q) ||
        (p.nik && p.nik.toLowerCase().includes(q)) ||
        (qDigits && p.nik && p.nik.includes(qDigits)) ||
        p.jenisKelamin.toLowerCase().includes(q) ||
        (umurStr && umurStr.includes(q)) ||
        p.alamat.toLowerCase().includes(q) ||
        p.nomorTelepon.toLowerCase().includes(q)
      );
    });
  }, [pasienList, searchQuery]);

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setPageNotice('');
    setIsFormOpen(true);
  };

  const openEditModal = (pasien: Pasien) => {
    const resolvedAge = resolveUmurPasien(pasien);
    setEditingId(pasien.id);
    setForm({
      nik: pasien.nik || '',
      nama: pasien.nama,
      jenisKelamin: pasien.jenisKelamin,
      tanggalLahir: pasien.tanggalLahir || '',
      umur: resolvedAge !== undefined ? String(resolvedAge) : '',
      alamat: pasien.alamat,
      nomorTelepon: pasien.nomorTelepon,
    });
    setErrorMsg('');
    setPageNotice('');
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setErrorMsg('');
  };

  const handleRequestDelete = (pasien: Pasien) => {
    if (isPasienMasihDirawat(pasien.id)) {
      setPageNotice(
        `Pasien "${pasien.nama}" saat ini berstatus Masih Dirawat. Catat pasien keluar atau hapus data rawat inapnya terlebih dahulu sebelum menghapus data pasien.`
      );
      return;
    }
    setPageNotice('');
    setDeleteTarget(pasien);
  };

  const editingActivePatient = editingId
    ? isPasienMasihDirawat(editingId)
    : false;

  const handleTanggalLahirChange = (nextDate: string) => {
    const calculated = nextDate ? hitungUmurDariTanggalLahir(nextDate) : undefined;
    setForm((prev) => ({
      ...prev,
      tanggalLahir: nextDate,
      umur:
        calculated !== undefined
          ? String(calculated)
          : nextDate
          ? prev.umur
          : prev.umur,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nikClean = form.nik.replace(/\D/g, '');
    const nama = form.nama.trim().replace(/\s+/g, ' ');
    const alamat = form.alamat.trim().replace(/\s+/g, ' ');
    const telp = form.nomorTelepon.trim();
    const dob = form.tanggalLahir.trim();
    const umurInput = form.umur.trim();

    if (!nikClean || !nama || !alamat || !telp) {
      setErrorMsg('NIK, Nama Lengkap, Alamat, dan Nomor Telepon wajib diisi.');
      return;
    }

    if (!dob && !umurInput) {
      setErrorMsg(
        'Tanggal Lahir atau Umur wajib diisi salah satu (umur dihitung otomatis jika tanggal lahir diisi).'
      );
      return;
    }

    if (!/^\d{16}$/.test(nikClean)) {
      setErrorMsg('NIK wajib terdiri dari tepat 16 digit angka.');
      return;
    }

    const isDuplicateNik = pasienList.some(
      (p) => p.id !== editingId && p.nik && p.nik.replace(/\D/g, '') === nikClean
    );
    if (isDuplicateNik) {
      setErrorMsg('NIK tersebut sudah terdaftar pada data pasien lain.');
      return;
    }

    if (nama.length < 2) {
      setErrorMsg('Nama pasien minimal 2 huruf.');
      return;
    }

    const today = getTodayIso();
    if (dob && dob > today) {
      setErrorMsg('Tanggal lahir tidak boleh melebihi tanggal hari ini.');
      return;
    }

    let finalUmur: number | undefined;
    if (dob) {
      finalUmur = hitungUmurDariTanggalLahir(dob);
    } else if (umurInput) {
      const parsedAge = parseInt(umurInput, 10);
      if (Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 130) {
        setErrorMsg('Umur harus berupa angka antara 0 sampai 130 tahun.');
        return;
      }
      finalUmur = parsedAge;
    }

    const digitsOnly = telp.replace(/\D/g, '');
    if (
      !/^[0-9+\-\s()]+$/.test(telp) ||
      digitsOnly.length < 8 ||
      digitsOnly.length > 15
    ) {
      setErrorMsg('Nomor telepon tidak valid (gunakan 8–15 digit angka).');
      return;
    }

    const isDuplicate = pasienList.some(
      (p) =>
        p.id !== editingId &&
        normalizeText(p.nama) === normalizeText(nama) &&
        ((dob && p.tanggalLahir === dob) ||
          (!dob &&
            !p.tanggalLahir &&
            finalUmur !== undefined &&
            resolveUmurPasien(p) === finalUmur))
    );
    if (isDuplicate) {
      setErrorMsg(
        'Pasien dengan nama dan tanggal lahir atau umur yang sama sudah terdaftar.'
      );
      return;
    }

    if (editingId) {
      const original = pasienList.find((p) => p.id === editingId);
      if (
        original &&
        isPasienMasihDirawat(editingId) &&
        original.jenisKelamin !== form.jenisKelamin
      ) {
        setErrorMsg(
          'Jenis kelamin tidak dapat diubah selama pasien berstatus Masih Dirawat.'
        );
        return;
      }

      onUpdatePasien({
        id: editingId,
        nik: nikClean,
        nama,
        jenisKelamin: form.jenisKelamin,
        tanggalLahir: dob,
        umur: finalUmur,
        alamat,
        nomorTelepon: telp,
      });
    } else {
      onAddPasien({
        id: generateId('psn'),
        nik: nikClean,
        nama,
        jenisKelamin: form.jenisKelamin,
        tanggalLahir: dob,
        umur: finalUmur,
        alamat,
        nomorTelepon: telp,
      });
    }

    closeFormModal();
  };

  const dobHasAutoAge = Boolean(
    form.tanggalLahir && hitungUmurDariTanggalLahir(form.tanggalLahir) !== undefined
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F2942] sm:text-2xl">
            Data Pasien
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Kelola data identitas dan umur pasien UPTD Puskesmas Pasi Mali.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Pasien</span>
        </button>
      </div>

      {pageNotice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{pageNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageNotice('')}
            className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
            aria-label="Tutup pemberitahuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Pencarian & Tabel */}
      <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIK, umur, alamat, atau telepon..."
              aria-label="Cari data pasien"
              className="w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Menampilkan {filteredPasien.length} dari {pasienList.length} pasien
          </p>
        </div>

        {filteredPasien.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {searchQuery.trim()
                ? 'Tidak ada pasien yang sesuai dengan pencarian.'
                : 'Belum ada data pasien.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {searchQuery.trim()
                ? 'Coba gunakan kata kunci nama, NIK, umur, alamat, atau nomor telepon lainnya.'
                : 'Klik tombol Tambah Pasien untuk mendaftarkan pasien baru.'}
            </p>
            {searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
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
                Tambah Pasien
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                  <th className="px-5 py-3.5">Nama Lengkap</th>
                  <th className="px-5 py-3.5">NIK</th>
                  <th className="px-5 py-3.5">Jenis Kelamin</th>
                  <th className="px-5 py-3.5">Tanggal Lahir</th>
                  <th className="px-5 py-3.5">Umur</th>
                  <th className="px-5 py-3.5">Alamat</th>
                  <th className="px-5 py-3.5">No. Telepon</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100/70">
                {filteredPasien.map((pasien) => {
                  const umurDisplay = formatUmur(resolveUmurPasien(pasien));
                  return (
                    <tr
                      key={pasien.id}
                      className="hover:bg-emerald-50/50 transition-colors"
                    >
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {pasien.nama}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {maskNik(pasien.nik)}
                      </td>
                      <td className="px-5 py-4 text-slate-700 whitespace-nowrap">
                        {pasien.jenisKelamin}
                      </td>
                      <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {pasien.tanggalLahir
                          ? formatTanggalId(pasien.tanggalLahir)
                          : '-'}
                      </td>
                      <td className="px-5 py-4 font-medium text-emerald-800 tabular-nums whitespace-nowrap">
                        {umurDisplay}
                      </td>
                      <td className="px-5 py-4 text-slate-600 max-w-xs">
                        {pasien.alamat}
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {pasien.nomorTelepon}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(pasien)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F2FBF6] px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
                            aria-label={`Lihat detail pasien ${pasien.nama}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(pasien)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                            aria-label={`Edit pasien ${pasien.nama}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(pasien)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                            aria-label={`Hapus pasien ${pasien.nama}`}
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

      {/* Modal Form Tambah / Edit Pasien */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pasien-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="pasien-modal-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  {editingId ? 'Edit Data Pasien' : 'Tambah Data Pasien'}
                </h3>
                <p className="text-xs text-slate-600">
                  Lengkapi identitas dan umur pasien dengan benar.
                </p>
              </div>
              <button
                type="button"
                onClick={closeFormModal}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100/70 hover:text-emerald-800 transition-colors"
                aria-label="Tutup form"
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

              <div>
                <label
                  htmlFor="nikPasien"
                  className="block text-xs font-semibold text-slate-700"
                >
                  NIK (Nomor Induk Kependudukan)
                </label>
                <input
                  id="nikPasien"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  value={form.nik}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      nik: e.target.value.replace(/\D/g, '').slice(0, 16),
                    })
                  }
                  placeholder="Masukkan 16 digit NIK sesuai KTP/KK"
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 font-mono text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Diperlukan untuk pencatatan riwayat keluhan dan disamarkan pada tampilan laporan.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="namaPasien"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Nama Lengkap
                  </label>
                  <input
                    id="namaPasien"
                    type="text"
                    required
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    placeholder="Masukkan nama lengkap"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="jenisKelamin"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Jenis Kelamin
                  </label>
                  <select
                    id="jenisKelamin"
                    value={form.jenisKelamin}
                    disabled={editingActivePatient}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        jenisKelamin: e.target.value as JenisKelamin,
                      })
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                  {editingActivePatient && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Tidak dapat diubah saat pasien berstatus Masih Dirawat.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="tanggalLahir"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tanggal Lahir (Opsional jika isi umur)
                  </label>
                  <input
                    id="tanggalLahir"
                    type="date"
                    max={getTodayIso()}
                    value={form.tanggalLahir}
                    onChange={(e) => handleTanggalLahirChange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="umurPasien"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Umur (Tahun)
                  </label>
                  <input
                    id="umurPasien"
                    type="number"
                    min={0}
                    max={130}
                    readOnly={dobHasAutoAge}
                    required={!form.tanggalLahir}
                    value={form.umur}
                    onChange={(e) =>
                      setForm({ ...form, umur: e.target.value })
                    }
                    placeholder="Otomatis dari tgl lahir / isi manual"
                    className={`mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                      dobHasAutoAge ? 'bg-[#F4FBF7] font-semibold text-emerald-800' : 'bg-white'
                    }`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {dobHasAutoAge
                      ? 'Dihitung otomatis dari tanggal lahir.'
                      : 'Isi manual jika tanggal lahir tidak tersedia.'}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="nomorTelepon"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Nomor Telepon
                </label>
                <input
                  id="nomorTelepon"
                  type="tel"
                  required
                  value={form.nomorTelepon}
                  onChange={(e) =>
                    setForm({ ...form, nomorTelepon: e.target.value })
                  }
                  placeholder="Contoh: 081234567890"
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="alamatPasien"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Alamat Lengkap
                </label>
                <textarea
                  id="alamatPasien"
                  rows={2}
                  required
                  value={form.alamat}
                  onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                  placeholder="Masukkan alamat tempat tinggal pasien"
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
                  {editingId ? 'Simpan Perubahan' : 'Simpan Pasien'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Data Pasien */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pasien-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="pasien-detail-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  Detail Data Pasien
                </h3>
                <p className="text-xs text-slate-600">
                  {detailTarget.nama} · NIK {maskNik(detailTarget.nik)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100/70 hover:text-emerald-800 transition-colors"
                aria-label="Tutup detail pasien"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">Nama Lengkap</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {detailTarget.nama}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    NIK (Disamarkan)
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    {maskNik(detailTarget.nik)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Jenis Kelamin</p>
                  <p className="mt-1 text-slate-800">
                    {detailTarget.jenisKelamin}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Umur</p>
                  <p className="mt-1 font-semibold text-emerald-800 tabular-nums">
                    {formatUmur(resolveUmurPasien(detailTarget))}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Tanggal Lahir</p>
                  <p className="mt-1 text-slate-800 tabular-nums">
                    {detailTarget.tanggalLahir
                      ? formatTanggalId(detailTarget.tanggalLahir)
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">No. Telepon</p>
                  <p className="mt-1 font-mono text-xs font-medium text-slate-800 tabular-nums">
                    {detailTarget.nomorTelepon}
                  </p>
                </div>
              </div>

              <div className="border-t border-emerald-100 pt-4">
                <p className="text-xs font-medium text-slate-500">Alamat Lengkap</p>
                <p className="mt-1 leading-relaxed text-slate-800">
                  {detailTarget.alamat}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-[#F4FBF7] px-4 py-3 text-xs text-slate-700 tabular-nums">
                Status Perawatan:{' '}
                <strong
                  className={
                    isPasienMasihDirawat(detailTarget.id)
                      ? 'text-[#0284C7]'
                      : 'text-emerald-700'
                  }
                >
                  {isPasienMasihDirawat(detailTarget.id)
                    ? 'Masih Dirawat'
                    : 'Tidak Sedang Dirawat'}
                </strong>
                {' · '}Total Kunjungan Rawat Inap:{' '}
                <strong className="text-[#0F2942]">
                  {
                    rawatInapList.filter((ri) => ri.pasienId === detailTarget.id)
                      .length
                  }
                </strong>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-emerald-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    openEditModal(target);
                  }}
                  className="rounded-xl border border-emerald-200 bg-[#F2FBF6] px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                >
                  Edit Pasien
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
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Pasien"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus data pasien "${deleteTarget.nama}"?`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeletePasien(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
