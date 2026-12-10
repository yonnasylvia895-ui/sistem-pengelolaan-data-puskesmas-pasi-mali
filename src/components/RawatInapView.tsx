import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Kamar, ObatPasien, Pasien, RawatInap } from '../types';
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

interface RawatInapViewProps {
  rawatInapList: RawatInap[];
  pasienList: Pasien[];
  kamarList: Kamar[];
  obatPasienList?: ObatPasien[];
  onAddRawatInap: (record: RawatInap) => void;
  onUpdateRawatInap: (record: RawatInap) => void;
  onDeleteRawatInap: (id: string) => void;
}

interface RawatInapFormState {
  pasienId: string;
  kamarId: string;
  nomorBed: string;
  tanggalMasuk: string;
  tanggalKeluar: string;
  umur: string;
  tensiDarah: string;
  beratBadan: string;
  tinggiBadan: string;
  riwayatPenyakit: string;
  keluhan: string;
  diagnosis: string;
  catatanTambahan: string;
}

type StatusFilter = 'semua' | 'aktif' | 'keluar';

export function RawatInapView({
  rawatInapList,
  pasienList,
  kamarList,
  obatPasienList = [],
  onAddRawatInap,
  onUpdateRawatInap,
  onDeleteRawatInap,
}: RawatInapViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RawatInapFormState>({
    pasienId: '',
    kamarId: '',
    nomorBed: '',
    tanggalMasuk: '',
    tanggalKeluar: '',
    umur: '',
    tensiDarah: '',
    beratBadan: '',
    tinggiBadan: '',
    riwayatPenyakit: '',
    keluhan: '',
    diagnosis: '',
    catatanTambahan: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<RawatInap | null>(null);
  const [detailTarget, setDetailTarget] = useState<RawatInap | null>(null);

  const resolvePasienNama = (item: RawatInap) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    return found ? found.nama : item.pasienNamaFallback || 'Pasien tidak ditemukan';
  };

  const resolvePasienNik = (item: RawatInap) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    return found?.nik || item.pasienNikFallback || '';
  };

  const resolveItemUmur = (item: RawatInap): number | undefined => {
    if (typeof item.umur === 'number' && !Number.isNaN(item.umur)) {
      return item.umur;
    }
    const found = pasienList.find((p) => p.id === item.pasienId);
    return resolveUmurPasien(found);
  };

  const resolveKamarNama = (item: RawatInap) => {
    const found = kamarList.find((k) => k.id === item.kamarId);
    return found ? found.namaKamar : item.kamarNamaFallback || 'Kamar tidak ditemukan';
  };

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return [...rawatInapList]
      .filter((item) => {
        const aktif = isSedangDirawat(item.tanggalKeluar);
        if (statusFilter === 'aktif' && !aktif) return false;
        if (statusFilter === 'keluar' && aktif) return false;
        if (!q) return true;
        const nama = resolvePasienNama(item).toLowerCase();
        const nik = resolvePasienNik(item).toLowerCase();
        const kamar = resolveKamarNama(item).toLowerCase();
        const bed = `bed ${item.nomorBed}`;
        const keluhan = (item.keluhan || '').toLowerCase();
        const diagnosis = (item.diagnosis || '').toLowerCase();
        const riwayat = (item.riwayatPenyakit || '').toLowerCase();
        const tensi = (item.tensiDarah || '').toLowerCase();
        return (
          nama.includes(q) ||
          (nik && nik.includes(q)) ||
          (qDigits && nik && nik.includes(qDigits)) ||
          kamar.includes(q) ||
          bed.includes(q) ||
          keluhan.includes(q) ||
          diagnosis.includes(q) ||
          riwayat.includes(q) ||
          tensi.includes(q) ||
          item.tanggalMasuk.includes(q)
        );
      })
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
  }, [rawatInapList, pasienList, kamarList, searchQuery, statusFilter]);

  const getActiveOccupant = (
    kamarId: string,
    bedNo: number,
    ignoreRecordId: string | null
  ): RawatInap | undefined => {
    return rawatInapList.find(
      (ri) =>
        ri.id !== ignoreRecordId &&
        ri.kamarId === kamarId &&
        ri.nomorBed === bedNo &&
        isSedangDirawat(ri.tanggalKeluar)
    );
  };

  const getActiveAdmissionByPasien = (
    pasienId: string,
    ignoreRecordId: string | null
  ): RawatInap | undefined => {
    return rawatInapList.find(
      (ri) =>
        ri.id !== ignoreRecordId &&
        ri.pasienId === pasienId &&
        isSedangDirawat(ri.tanggalKeluar)
    );
  };

  const findFirstAvailableBed = (
    kamar: Kamar | undefined,
    ignoreRecordId: string | null
  ): string => {
    if (!kamar) return '';
    for (let i = 1; i <= kamar.jumlahBed; i += 1) {
      if (!getActiveOccupant(kamar.id, i, ignoreRecordId)) {
        return String(i);
      }
    }
    return '';
  };

  const findMatchingKamarForPasien = (pasienId: string): Kamar | undefined => {
    const pasien = pasienList.find((p) => p.id === pasienId);
    if (!pasien) return undefined;
    return kamarList.find((k) => k.untukJenisKelamin === pasien.jenisKelamin);
  };

  const openAddModal = () => {
    const availablePasien =
      pasienList.find((p) => !getActiveAdmissionByPasien(p.id, null)) ||
      pasienList[0];
    const matchedKamar = availablePasien
      ? findMatchingKamarForPasien(availablePasien.id)
      : kamarList[0];
    const firstBed = findFirstAvailableBed(matchedKamar, null);
    const pasienAge = resolveUmurPasien(availablePasien);

    setEditingId(null);
    setForm({
      pasienId: availablePasien?.id || '',
      kamarId: matchedKamar?.id || '',
      nomorBed: firstBed,
      tanggalMasuk: getTodayIso(),
      tanggalKeluar: '',
      umur: pasienAge !== undefined ? String(pasienAge) : '',
      tensiDarah: '',
      beratBadan: '',
      tinggiBadan: '',
      riwayatPenyakit: '',
      keluhan: '',
      diagnosis: '',
      catatanTambahan: '',
    });
    setErrorMsg('');
    setIsFormOpen(true);
  };

  const openEditModal = (item: RawatInap) => {
    const resolvedAge = resolveItemUmur(item);
    setEditingId(item.id);
    setForm({
      pasienId: item.pasienId,
      kamarId: item.kamarId,
      nomorBed: String(item.nomorBed),
      tanggalMasuk: item.tanggalMasuk,
      tanggalKeluar: item.tanggalKeluar,
      umur: resolvedAge !== undefined ? String(resolvedAge) : '',
      tensiDarah: item.tensiDarah || '',
      beratBadan: item.beratBadan || '',
      tinggiBadan: item.tinggiBadan || '',
      riwayatPenyakit: item.riwayatPenyakit || '',
      keluhan: item.keluhan || '',
      diagnosis: item.diagnosis || '',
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
    const matchedKamar = findMatchingKamarForPasien(newPasienId);
    const nextKamarId = matchedKamar?.id || '';
    const nextBed = findFirstAvailableBed(matchedKamar, editingId);
    const nextPasien = pasienList.find((p) => p.id === newPasienId);
    const nextAge = resolveUmurPasien(nextPasien);
    setForm((prev) => ({
      ...prev,
      pasienId: newPasienId,
      kamarId: nextKamarId,
      nomorBed: nextBed,
      umur: nextAge !== undefined ? String(nextAge) : '',
    }));
    setErrorMsg('');
  };

  const handleKamarChange = (newKamarId: string) => {
    const kamar = kamarList.find((k) => k.id === newKamarId);
    const nextBed = findFirstAvailableBed(kamar, editingId);
    setForm((prev) => ({
      ...prev,
      kamarId: newKamarId,
      nomorBed: nextBed,
    }));
    setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const selectedPasien = pasienList.find((p) => p.id === form.pasienId);
    if (!selectedPasien) {
      setErrorMsg('Silakan pilih pasien terlebih dahulu.');
      return;
    }

    const selectedKamar = kamarList.find((k) => k.id === form.kamarId);
    if (!selectedKamar) {
      setErrorMsg('Silakan pilih kamar rawat inap terlebih dahulu.');
      return;
    }

    if (selectedKamar.untukJenisKelamin !== selectedPasien.jenisKelamin) {
      setErrorMsg(
        `Pasien ${selectedPasien.jenisKelamin.toLowerCase()} harus ditempatkan di ${
          selectedPasien.jenisKelamin === 'Laki-laki'
            ? 'Kamar Pria'
            : 'Kamar Wanita'
        }.`
      );
      return;
    }

    const bedNum = parseInt(form.nomorBed, 10);
    if (Number.isNaN(bedNum) || bedNum < 1) {
      setErrorMsg('Silakan pilih tempat tidur yang tersedia.');
      return;
    }

    if (!form.tanggalMasuk) {
      setErrorMsg('Tanggal masuk wajib diisi.');
      return;
    }

    if (form.tanggalKeluar && form.tanggalKeluar < form.tanggalMasuk) {
      setErrorMsg('Tanggal keluar tidak boleh lebih awal dari tanggal masuk.');
      return;
    }

    let parsedUmur: number | undefined;
    if (form.umur.trim() !== '') {
      const ageVal = parseInt(form.umur.trim(), 10);
      if (Number.isNaN(ageVal) || ageVal < 0 || ageVal > 130) {
        setErrorMsg('Umur harus berupa angka antara 0 sampai 130 tahun.');
        return;
      }
      parsedUmur = ageVal;
    } else {
      parsedUmur = resolveUmurPasien(selectedPasien);
    }

    const tensiClean = form.tensiDarah.trim().replace(/\s+/g, ' ');
    const beratRaw = form.beratBadan.trim().replace(',', '.');
    if (beratRaw !== '') {
      const beratNum = parseFloat(beratRaw);
      if (Number.isNaN(beratNum) || beratNum <= 0 || beratNum > 350) {
        setErrorMsg('Berat badan (kg) harus berupa angka yang valid.');
        return;
      }
    }

    const tinggiRaw = form.tinggiBadan.trim().replace(',', '.');
    if (tinggiRaw !== '') {
      const tinggiNum = parseFloat(tinggiRaw);
      if (Number.isNaN(tinggiNum) || tinggiNum < 20 || tinggiNum > 260) {
        setErrorMsg('Tinggi badan (cm) harus berupa angka antara 20 sampai 260 cm.');
        return;
      }
    }

    const riwayatPenyakitClean = form.riwayatPenyakit.trim().replace(/\s+/g, ' ');
    const keluhanClean = form.keluhan.trim().replace(/\s+/g, ' ');
    const diagnosisClean = form.diagnosis.trim().replace(/\s+/g, ' ');
    const catatanClean = form.catatanTambahan.trim();

    if (!keluhanClean) {
      setErrorMsg('Keluhan pasien saat masuk wajib diisi.');
      return;
    }

    const willBeActive = isSedangDirawat(form.tanggalKeluar);
    if (willBeActive) {
      if (bedNum > selectedKamar.jumlahBed) {
        setErrorMsg(
          `Tempat tidur Bed ${bedNum} melebihi kapasitas ${selectedKamar.namaKamar} (${selectedKamar.jumlahBed} tempat tidur).`
        );
        return;
      }

      const activeInRoomCount = rawatInapList.filter(
        (ri) =>
          ri.id !== editingId &&
          ri.kamarId === selectedKamar.id &&
          isSedangDirawat(ri.tanggalKeluar)
      ).length;
      if (activeInRoomCount >= selectedKamar.jumlahBed) {
        setErrorMsg(
          `Kapasitas ${selectedKamar.namaKamar} (${selectedKamar.jumlahBed} tempat tidur) sudah penuh.`
        );
        return;
      }

      const existingBedOccupant = getActiveOccupant(
        selectedKamar.id,
        bedNum,
        editingId
      );
      if (existingBedOccupant) {
        setErrorMsg(
          `Bed ${bedNum} di ${selectedKamar.namaKamar} sudah ditempati oleh ${resolvePasienNama(
            existingBedOccupant
          )}. Silakan pilih tempat tidur lain yang tersedia.`
        );
        return;
      }

      const alreadyAdmitted = getActiveAdmissionByPasien(
        selectedPasien.id,
        editingId
      );
      if (alreadyAdmitted) {
        setErrorMsg(
          `${selectedPasien.nama} saat ini masih berstatus Masih Dirawat di ${resolveKamarNama(
            alreadyAdmitted
          )} (Bed ${alreadyAdmitted.nomorBed}).`
        );
        return;
      }
    }

    const payload: RawatInap = {
      id: editingId || generateId('ri'),
      pasienId: selectedPasien.id,
      kamarId: selectedKamar.id,
      nomorBed: bedNum,
      tanggalMasuk: form.tanggalMasuk,
      tanggalKeluar: form.tanggalKeluar,
      umur: parsedUmur,
      tensiDarah: tensiClean,
      beratBadan: beratRaw,
      tinggiBadan: tinggiRaw,
      riwayatPenyakit: riwayatPenyakitClean,
      keluhan: keluhanClean,
      diagnosis: diagnosisClean,
      catatanTambahan: catatanClean,
      pasienNamaFallback: selectedPasien.nama,
      pasienNikFallback: selectedPasien.nik || '',
      pasienJenisKelaminFallback: selectedPasien.jenisKelamin,
      kamarNamaFallback: selectedKamar.namaKamar,
    };

    if (editingId) {
      onUpdateRawatInap(payload);
    } else {
      onAddRawatInap(payload);
    }

    closeFormModal();
  };

  const selectedPasien = pasienList.find((p) => p.id === form.pasienId);
  const selectedKamar = kamarList.find((k) => k.id === form.kamarId);
  const editingRecord = editingId
    ? rawatInapList.find((r) => r.id === editingId)
    : undefined;

  const baseBedOptions = selectedKamar
    ? Array.from({ length: selectedKamar.jumlahBed }, (_, idx) => idx + 1)
    : [];
  const bedOptions =
    editingRecord &&
    selectedKamar &&
    editingRecord.kamarId === selectedKamar.id &&
    editingRecord.nomorBed > selectedKamar.jumlahBed &&
    !baseBedOptions.includes(editingRecord.nomorBed)
      ? [...baseBedOptions, editingRecord.nomorBed]
      : baseBedOptions;

  const availableBedCount = baseBedOptions.filter(
    (bedNo) => !getActiveOccupant(selectedKamar?.id || '', bedNo, editingId)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F2942] sm:text-2xl">
            Data Rawat Inap
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Catat pasien rawat inap beserta umur, pemeriksaan fisik, riwayat penyakit, keluhan, dan penempatan tempat tidur.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Catat Rawat Inap</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
        {/* Bar Pencarian & Filter Status */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari pasien, NIK, keluhan, riwayat, atau kamar..."
                aria-label="Cari data rawat inap"
                className="w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-[#F2FBF6] p-1 border border-emerald-200/70">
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
                onClick={() => setStatusFilter('aktif')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === 'aktif'
                    ? 'bg-white text-[#0284C7] shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                Masih Dirawat
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('keluar')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  statusFilter === 'keluar'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-emerald-900'
                }`}
              >
                Sudah Keluar
              </button>
            </div>
          </div>

          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Menampilkan {filteredList.length} dari {rawatInapList.length} pencatatan
          </p>
        </div>

        {filteredList.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              {searchQuery.trim() || statusFilter !== 'semua'
                ? 'Tidak ada data rawat inap yang sesuai dengan pencarian.'
                : 'Belum ada data rawat inap.'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {searchQuery.trim() || statusFilter !== 'semua'
                ? 'Ubah kata kunci pencarian atau pilih filter status lainnya.'
                : 'Klik tombol Catat Rawat Inap untuk memasukkan data pasien rawat inap baru.'}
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
                Catat Rawat Inap
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                  <th className="px-5 py-3.5">Nama Pasien</th>
                  <th className="px-5 py-3.5">Kamar &amp; Bed</th>
                  <th className="px-5 py-3.5">Keluhan &amp; Pemeriksaan</th>
                  <th className="px-5 py-3.5">Tanggal Masuk</th>
                  <th className="px-5 py-3.5">Tanggal Keluar</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100/70">
                {filteredList.map((item) => {
                  const pasienNama = resolvePasienNama(item);
                  const dirawat = isSedangDirawat(item.tanggalKeluar);
                  const hasKeluhan = Boolean(item.keluhan?.trim());
                  const umur = resolveItemUmur(item);
                  const vitalBits: string[] = [];
                  if (item.tensiDarah?.trim()) vitalBits.push(`TD ${item.tensiDarah.trim()}`);
                  if (item.beratBadan?.trim()) vitalBits.push(`BB ${item.beratBadan.trim()} kg`);
                  if (item.tinggiBadan?.trim()) vitalBits.push(`TB ${item.tinggiBadan.trim()} cm`);

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-emerald-50/50 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {pasienNama}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                          NIK: {maskNik(resolvePasienNik(item))}
                          {umur !== undefined ? ` · ${umur} thn` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="text-slate-700 font-medium">
                          {resolveKamarNama(item)}
                        </p>
                        <p className="mt-0.5 font-mono text-xs font-medium text-emerald-800 tabular-nums">
                          Bed {item.nomorBed}
                        </p>
                      </td>
                      <td className="px-5 py-4 max-w-xs">
                        {hasKeluhan ? (
                          <div>
                            <p className="text-sm text-slate-800 line-clamp-2">
                              {item.keluhan}
                            </p>
                            {item.diagnosis?.trim() && (
                              <p className="mt-0.5 text-xs text-slate-500 truncate">
                                Diagnosis: {item.diagnosis}
                              </p>
                            )}
                            {vitalBits.length > 0 && (
                              <p className="mt-0.5 text-xs text-emerald-800 truncate tabular-nums">
                                {vitalBits.join(' · ')}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Belum ada catatan keluhan
                          </span>
                        )}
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
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F2FBF6] px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
                            aria-label={`Lihat detail rawat inap ${pasienNama}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 transition-colors"
                            aria-label={`Edit rawat inap ${pasienNama}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                            aria-label={`Hapus rawat inap ${pasienNama}`}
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

      {/* Modal Form Tambah / Edit Rawat Inap */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rawat-inap-modal-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="rawat-inap-modal-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  {editingId ? 'Edit Data Rawat Inap' : 'Catat Pasien Rawat Inap'}
                </h3>
                <p className="text-xs text-slate-600">
                  Pilih pasien, kamar, tempat tidur, serta lengkapi pemeriksaan fisik dan keluhan pasien.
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="pilihPasien"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Pilih Pasien
                  </label>
                  <select
                    id="pilihPasien"
                    required
                    value={form.pasienId}
                    onChange={(e) => handlePasienChange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">-- Pilih Pasien --</option>
                    {pasienList.map((p) => {
                      const sudahAktif = Boolean(
                        getActiveAdmissionByPasien(p.id, editingId)
                      );
                      return (
                        <option key={p.id} value={p.id}>
                          {p.nama} ({p.jenisKelamin})
                          {sudahAktif ? ' — Masih Dirawat' : ''}
                        </option>
                      );
                    })}
                  </select>
                  {pasienList.length === 0 && (
                    <p className="mt-1.5 text-xs text-amber-700">
                      Data pasien masih kosong. Silakan tambah pasien terlebih dahulu di menu Data Pasien.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="umurRawatInap"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Umur (Tahun)
                  </label>
                  <input
                    id="umurRawatInap"
                    type="number"
                    min={0}
                    max={130}
                    value={form.umur}
                    onChange={(e) =>
                      setForm({ ...form, umur: e.target.value })
                    }
                    placeholder="Otomatis dari data pasien"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] px-3.5 py-2.5 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pilihKamar"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Pilih Kamar
                  </label>
                  <select
                    id="pilihKamar"
                    required
                    value={form.kamarId}
                    onChange={(e) => handleKamarChange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">-- Pilih Kamar --</option>
                    {kamarList.map((k) => {
                      const mismatch =
                        selectedPasien &&
                        k.untukJenisKelamin !== selectedPasien.jenisKelamin;
                      return (
                        <option key={k.id} value={k.id} disabled={Boolean(mismatch)}>
                          {k.namaKamar}
                          {mismatch ? ` (Khusus ${k.untukJenisKelamin})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  {selectedPasien && (
                    <p className="mt-1.5 text-xs text-slate-500">
                      Kamar otomatis disesuaikan untuk pasien{' '}
                      {selectedPasien.jenisKelamin.toLowerCase()}.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pilihBed"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Pilih Tempat Tidur (Bed)
                  </label>
                  <select
                    id="pilihBed"
                    required
                    value={form.nomorBed}
                    onChange={(e) =>
                      setForm({ ...form, nomorBed: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="">-- Pilih Bed --</option>
                    {bedOptions.map((bedNo) => {
                      const occupant = getActiveOccupant(
                        selectedKamar?.id || '',
                        bedNo,
                        editingId
                      );
                      const isOccupied = Boolean(occupant);
                      const isHistoricalOverCapacity =
                        selectedKamar && bedNo > selectedKamar.jumlahBed;
                      return (
                        <option
                          key={bedNo}
                          value={String(bedNo)}
                          disabled={isOccupied}
                        >
                          Bed {bedNo} —{' '}
                          {isOccupied
                            ? `Terisi (${resolvePasienNama(occupant!)})`
                            : isHistoricalOverCapacity
                            ? 'Riwayat Lama'
                            : 'Tersedia'}
                        </option>
                      );
                    })}
                  </select>
                  {selectedKamar && (
                    <p
                      className={`mt-1.5 text-xs tabular-nums ${
                        availableBedCount === 0
                          ? 'text-red-600 font-medium'
                          : 'text-emerald-700 font-medium'
                      }`}
                    >
                      {availableBedCount === 0
                        ? `Semua tempat tidur di ${selectedKamar.namaKamar} sedang penuh.`
                        : `${availableBedCount} dari ${selectedKamar.jumlahBed} tempat tidur tersedia.`}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="tanggalMasuk"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tanggal Masuk
                  </label>
                  <input
                    id="tanggalMasuk"
                    type="date"
                    required
                    value={form.tanggalMasuk}
                    onChange={(e) =>
                      setForm({ ...form, tanggalMasuk: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="tanggalKeluar"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Tanggal Keluar (Opsional)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, tanggalKeluar: getTodayIso() })
                      }
                      className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 transition-colors"
                    >
                      Isi Hari Ini
                    </button>
                  </div>
                  <input
                    id="tanggalKeluar"
                    type="date"
                    min={form.tanggalMasuk || undefined}
                    value={form.tanggalKeluar}
                    onChange={(e) =>
                      setForm({ ...form, tanggalKeluar: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Kosongkan jika Masih Dirawat. Isi saat keluar agar bed kembali Tersedia.
                  </p>
                </div>
              </div>

              {/* Pemeriksaan Fisik & Vital */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-emerald-100 bg-[#F4FBF7] p-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="tensiDarah"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tensi Darah
                  </label>
                  <input
                    id="tensiDarah"
                    type="text"
                    value={form.tensiDarah}
                    onChange={(e) =>
                      setForm({ ...form, tensiDarah: e.target.value })
                    }
                    placeholder="Contoh: 120/80 mmHg"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="beratBadan"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Berat Badan (kg)
                  </label>
                  <input
                    id="beratBadan"
                    type="text"
                    inputMode="decimal"
                    value={form.beratBadan}
                    onChange={(e) =>
                      setForm({ ...form, beratBadan: e.target.value })
                    }
                    placeholder="Contoh: 60"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="tinggiBadan"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tinggi Badan (cm)
                  </label>
                  <input
                    id="tinggiBadan"
                    type="text"
                    inputMode="decimal"
                    value={form.tinggiBadan}
                    onChange={(e) =>
                      setForm({ ...form, tinggiBadan: e.target.value })
                    }
                    placeholder="Contoh: 165"
                    className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="riwayatPenyakit"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Riwayat Penyakit
                </label>
                <textarea
                  id="riwayatPenyakit"
                  rows={2}
                  value={form.riwayatPenyakit}
                  onChange={(e) =>
                    setForm({ ...form, riwayatPenyakit: e.target.value })
                  }
                  placeholder="Contoh: Hipertensi, Diabetes Melitus, Asma, atau Tidak ada"
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="keluhanPasien"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Keluhan Pasien
                </label>
                <textarea
                  id="keluhanPasien"
                  rows={2}
                  required
                  value={form.keluhan}
                  onChange={(e) =>
                    setForm({ ...form, keluhan: e.target.value })
                  }
                  placeholder="Catat keluhan yang dialami pasien saat masuk rawat inap"
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="diagnosisPasien"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Diagnosis
                </label>
                <input
                  id="diagnosisPasien"
                  type="text"
                  value={form.diagnosis}
                  onChange={(e) =>
                    setForm({ ...form, diagnosis: e.target.value })
                  }
                  placeholder="Contoh: Observasi Febris, ISPA, atau diagnosis medis"
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label
                  htmlFor="catatanTambahan"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="catatanTambahan"
                  rows={2}
                  value={form.catatanTambahan}
                  onChange={(e) =>
                    setForm({ ...form, catatanTambahan: e.target.value })
                  }
                  placeholder="Catatan tindakan, riwayat alergi, atau keterangan perawatan lainnya"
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
                  {editingId ? 'Simpan Perubahan' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Rawat Inap & Keluhan */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rawat-inap-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="rawat-inap-detail-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  Detail Data Rawat Inap Pasien
                </h3>
                <p className="text-xs text-slate-600">
                  {resolvePasienNama(detailTarget)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100/70 hover:text-emerald-800 transition-colors"
                aria-label="Tutup detail"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Nama Pasien</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {resolvePasienNama(detailTarget)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    NIK (Disamarkan)
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    {maskNik(resolvePasienNik(detailTarget))}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Umur</p>
                  <p className="mt-1 font-semibold text-emerald-800 tabular-nums">
                    {formatUmur(resolveItemUmur(detailTarget))}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Kamar &amp; Tempat Tidur
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {resolveKamarNama(detailTarget)} · Bed {detailTarget.nomorBed}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Tanggal Masuk</p>
                  <p className="mt-1 text-slate-800 tabular-nums">
                    {formatTanggalId(detailTarget.tanggalMasuk)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Tanggal Keluar</p>
                  <p className="mt-1 text-slate-800 tabular-nums">
                    {isSedangDirawat(detailTarget.tanggalKeluar)
                      ? '-'
                      : formatTanggalId(detailTarget.tanggalKeluar)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Status</p>
                  <p
                    className={`mt-1 font-semibold ${
                      isSedangDirawat(detailTarget.tanggalKeluar)
                        ? 'text-[#0284C7]'
                        : 'text-emerald-700'
                    }`}
                  >
                    {isSedangDirawat(detailTarget.tanggalKeluar)
                      ? 'Masih Dirawat'
                      : 'Sudah Keluar'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-100 bg-[#F4FBF7] p-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Tensi Darah</p>
                  <p className="mt-1 font-semibold text-[#0F2942] tabular-nums">
                    {detailTarget.tensiDarah?.trim() || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Berat Badan</p>
                  <p className="mt-1 font-semibold text-[#0F2942] tabular-nums">
                    {detailTarget.beratBadan?.trim()
                      ? `${detailTarget.beratBadan.trim()} kg`
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Tinggi Badan</p>
                  <p className="mt-1 font-semibold text-[#0F2942] tabular-nums">
                    {detailTarget.tinggiBadan?.trim()
                      ? `${detailTarget.tinggiBadan.trim()} cm`
                      : '-'}
                  </p>
                </div>
              </div>

              <div className="space-y-4 border-t border-emerald-100 pt-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Riwayat Penyakit
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-900">
                    {detailTarget.riwayatPenyakit?.trim() || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Keluhan Pasien
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-900">
                    {detailTarget.keluhan?.trim() || 'Belum ada keluhan tercatat.'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500">Diagnosis</p>
                  <p className="mt-1 leading-relaxed text-slate-900">
                    {detailTarget.diagnosis?.trim() || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Catatan Tambahan
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                    {detailTarget.catatanTambahan?.trim() || '-'}
                  </p>
                </div>

                {(() => {
                  const linkedObat = obatPasienList.filter(
                    (o) => o.rawatInapId === detailTarget.id
                  );
                  if (linkedObat.length === 0) return null;
                  return (
                    <div className="border-t border-emerald-100 pt-4">
                      <p className="text-xs font-bold text-[#0F2942]">
                        Obat Pasien Terkait ({linkedObat.length} Catatan)
                      </p>
                      <div className="mt-2.5 divide-y divide-emerald-100 rounded-xl border border-emerald-200/80 bg-[#F9FDFB]">
                        {linkedObat.map((obat) => (
                          <div
                            key={obat.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#0F2942]">
                                {obat.namaObat} · {obat.dosis} ({obat.jumlah})
                              </p>
                              <p className="mt-0.5 text-slate-600 tabular-nums">
                                {obat.aturanPakai} · {obat.waktuPemberian} ·{' '}
                                {formatTanggalId(obat.tanggalPemberian)}
                              </p>
                            </div>
                            <span
                              className={`font-semibold ${
                                obat.status === 'Sudah Diberikan'
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {obat.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-emerald-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    const item = detailTarget;
                    setDetailTarget(null);
                    openEditModal(item);
                  }}
                  className="rounded-xl border border-emerald-200 bg-[#F2FBF6] px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                >
                  Edit Data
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
        title="Hapus Catatan Rawat Inap"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus catatan rawat inap atas nama "${resolvePasienNama(
                deleteTarget
              )}"?`
            : ''
        }
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteRawatInap(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
