import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Kamar, Pasien, RawatInap } from '../types';
import {
  formatTanggalId,
  getTodayIso,
  isSedangDirawat,
  maskNik,
} from '../utils/format';

interface LaporanViewProps {
  rawatInapList: RawatInap[];
  pasienList: Pasien[];
  kamarList: Kamar[];
}

type StatusFilter = 'semua' | 'aktif' | 'keluar';
type LaporanTab = 'rawat-inap' | 'keluhan';

export function LaporanView({
  rawatInapList,
  pasienList,
  kamarList,
}: LaporanViewProps) {
  const [activeTab, setActiveTab] = useState<LaporanTab>('rawat-inap');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [searchKeluhan, setSearchKeluhan] = useState('');
  const [detailKeluhan, setDetailKeluhan] = useState<RawatInap | null>(null);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [printNotice, setPrintNotice] = useState('');

  const invalidDateRange =
    Boolean(tanggalMulai && tanggalSelesai && tanggalMulai > tanggalSelesai);

  const resolvePasien = (item: RawatInap) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    return {
      nama: found ? found.nama : item.pasienNamaFallback || 'Pasien tidak ditemukan',
      nik: found?.nik || item.pasienNikFallback || '',
      jenisKelamin: found
        ? found.jenisKelamin
        : item.pasienJenisKelaminFallback || '-',
    };
  };

  const resolveKamar = (item: RawatInap) => {
    const found = kamarList.find((k) => k.id === item.kamarId);
    return found ? found.namaKamar : item.kamarNamaFallback || 'Kamar tidak ditemukan';
  };

  const hasSavedComplaint = (item: RawatInap) =>
    Boolean(
      item.keluhan?.trim() ||
        item.diagnosis?.trim() ||
        item.catatanTambahan?.trim()
    );

  const filteredData = useMemo(() => {
    if (invalidDateRange) return [];
    return [...rawatInapList]
      .filter((item) => {
        if (tanggalMulai && item.tanggalMasuk < tanggalMulai) return false;
        if (tanggalSelesai && item.tanggalMasuk > tanggalSelesai) return false;
        const aktif = isSedangDirawat(item.tanggalKeluar);
        if (statusFilter === 'aktif' && !aktif) return false;
        if (statusFilter === 'keluar' && aktif) return false;
        return true;
      })
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
  }, [rawatInapList, tanggalMulai, tanggalSelesai, statusFilter, invalidDateRange]);

  const totalSavedComplaints = useMemo(
    () => rawatInapList.filter(hasSavedComplaint).length,
    [rawatInapList]
  );

  const filteredKeluhanData = useMemo(() => {
    if (invalidDateRange) return [];
    const q = searchKeluhan.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');

    return [...rawatInapList]
      .filter((item) => {
        if (!hasSavedComplaint(item)) return false;
        if (tanggalMulai && item.tanggalMasuk < tanggalMulai) return false;
        if (tanggalSelesai && item.tanggalMasuk > tanggalSelesai) return false;
        if (!q) return true;

        const pasien = resolvePasien(item);
        const namaMatch = pasien.nama.toLowerCase().includes(q);
        const rawNik = pasien.nik.replace(/\D/g, '');
        const nikMatch =
          (pasien.nik && pasien.nik.toLowerCase().includes(q)) ||
          (qDigits.length > 0 && rawNik.includes(qDigits)) ||
          maskNik(pasien.nik).toLowerCase().includes(q);

        return namaMatch || nikMatch;
      })
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
  }, [
    rawatInapList,
    pasienList,
    tanggalMulai,
    tanggalSelesai,
    searchKeluhan,
    invalidDateRange,
  ]);

  const detailPatientHistory = useMemo(() => {
    if (!detailKeluhan) return [];
    return [...rawatInapList]
      .filter(
        (ri) => ri.pasienId === detailKeluhan.pasienId && hasSavedComplaint(ri)
      )
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
  }, [detailKeluhan, rawatInapList]);

  const masihDirawatCount = filteredData.filter((item) =>
    isSedangDirawat(item.tanggalKeluar)
  ).length;
  const sudahKeluarCount = filteredData.length - masihDirawatCount;

  const handleReset = () => {
    setTanggalMulai('');
    setTanggalSelesai('');
    setStatusFilter('semua');
    setSearchKeluhan('');
  };

  const periodeLabel =
    tanggalMulai || tanggalSelesai
      ? `${tanggalMulai ? formatTanggalId(tanggalMulai) : 'Awal'} s/d ${
          tanggalSelesai ? formatTanggalId(tanggalSelesai) : 'Sekarang'
        }`
      : 'Semua Tanggal';

  const handleOpenPrintPreview = () => {
    setPrintNotice('');
    setIsPrintPreviewOpen(true);
  };

  const handleTriggerBrowserPrint = () => {
    setPrintNotice('');
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };

    window.addEventListener('beforeprint', onBeforePrint, { once: true });

    try {
      window.print();
    } catch {
      // Handled by fallback notice below
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!beforePrintFired) {
        setPrintNotice(
          'Dialog cetak browser dibatasi oleh tampilan pratinjau. Gunakan tombol Unduh PDF untuk menyimpan dan mencetak laporan.'
        );
      }
    }, 300);
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(11, 37, 69);
    doc.text('UPTD PUSKESMAS PASI MALI', 14, 16);

    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('Laporan Data Rawat Inap & Riwayat Keluhan Pasien', 14, 22);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Periode Tanggal Masuk: ${periodeLabel}`, 14, 28);
    doc.text(
      `Rawat Inap: ${filteredData.length} (Masih Dirawat: ${masihDirawatCount}, Sudah Keluar: ${sudahKeluarCount}) · Riwayat Keluhan: ${filteredKeluhanData.length}`,
      14,
      33.5
    );

    // 1. Tabel Rekapitulasi Rawat Inap
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(11, 37, 69);
    doc.text('1. Rekapitulasi Data Rawat Inap', 14, 41);

    const rows = filteredData.map((item, idx) => {
      const pasien = resolvePasien(item);
      const dirawat = isSedangDirawat(item.tanggalKeluar);
      return [
        String(idx + 1),
        pasien.nama,
        pasien.jenisKelamin,
        resolveKamar(item),
        `Bed ${item.nomorBed}`,
        formatTanggalId(item.tanggalMasuk),
        dirawat ? '-' : formatTanggalId(item.tanggalKeluar),
        dirawat ? 'Masih Dirawat' : 'Sudah Keluar',
      ];
    });

    autoTable(doc, {
      startY: 44,
      head: [
        [
          'No.',
          'Nama Pasien',
          'Jenis Kelamin',
          'Kamar',
          'Tempat Tidur',
          'Tanggal Masuk',
          'Tanggal Keluar',
          'Status',
        ],
      ],
      body:
        rows.length > 0
          ? rows
          : [['-', 'Tidak ada data rawat inap pada periode ini', '', '', '', '', '', '']],
      theme: 'grid',
      headStyles: {
        fillColor: [11, 37, 69],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [15, 23, 42],
      },
      alternateRowStyles: {
        fillColor: [240, 247, 252],
      },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        4: { cellWidth: 24 },
      },
      margin: { left: 14, right: 14 },
    });

    const firstTableFinalY =
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || 110;

    let secondStartY = firstTableFinalY + 12;
    if (secondStartY > 150) {
      doc.addPage();
      secondStartY = 18;
    }

    // 2. Tabel Riwayat Keluhan Pasien
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(11, 37, 69);
    doc.text('2. Riwayat Keluhan Pasien', 14, secondStartY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const keluhanSubtitle = searchKeluhan.trim()
      ? `Total: ${filteredKeluhanData.length} riwayat (Filter pencarian: "${searchKeluhan.trim()}")`
      : `Total: ${filteredKeluhanData.length} riwayat keluhan tersimpan`;
    doc.text(keluhanSubtitle, 14, secondStartY + 5);

    const keluhanRows = filteredKeluhanData.map((item, idx) => {
      const pasien = resolvePasien(item);
      const dirawat = isSedangDirawat(item.tanggalKeluar);
      return [
        String(idx + 1),
        formatTanggalId(item.tanggalMasuk),
        pasien.nama,
        maskNik(pasien.nik),
        item.keluhan?.trim() || '-',
        item.diagnosis?.trim() || '-',
        item.catatanTambahan?.trim() || '-',
        `${resolveKamar(item)} (Bed ${item.nomorBed})`,
        dirawat ? 'Masih Dirawat' : formatTanggalId(item.tanggalKeluar),
      ];
    });

    autoTable(doc, {
      startY: secondStartY + 8,
      head: [
        [
          'No.',
          'Tgl Masuk',
          'Nama Pasien',
          'NIK',
          'Keluhan Pasien',
          'Diagnosis',
          'Catatan Tambahan',
          'Kamar',
          'Tgl Keluar',
        ],
      ],
      body:
        keluhanRows.length > 0
          ? keluhanRows
          : [
              [
                '-',
                '-',
                'Belum ada riwayat keluhan pasien yang tersimpan pada periode ini',
                '',
                '',
                '',
                '',
                '',
                '',
              ],
            ],
      theme: 'grid',
      headStyles: {
        fillColor: [11, 37, 69],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [15, 23, 42],
      },
      alternateRowStyles: {
        fillColor: [240, 247, 252],
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 24 },
        3: { cellWidth: 32 },
        7: { cellWidth: 32 },
        8: { cellWidth: 25 },
      },
      margin: { left: 14, right: 14 },
    });

    const finalY =
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || 120;

    let footerY = finalY + 12;
    if (footerY > 188) {
      doc.addPage();
      footerY = 20;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Dicetak pada: ${formatTanggalId(getTodayIso())}`,
      14,
      footerY
    );
    doc.text('Petugas UPTD Puskesmas Pasi Mali', 225, footerY);

    doc.save(`Laporan-Puskesmas-Pasi-Mali-${getTodayIso()}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className={isPrintPreviewOpen ? 'no-print space-y-6' : 'space-y-6'}>
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0B2545] sm:text-2xl">
              Laporan Rawat Inap &amp; Riwayat Keluhan
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pantau rekapitulasi rawat inap dan riwayat keluhan pasien berdasarkan periode tanggal, nama, atau NIK.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-[#0B2545] hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Unduh PDF</span>
            </button>

            <button
              type="button"
              onClick={handleOpenPrintPreview}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#133A6B] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {/* Tab Navigasi Laporan */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-[0_1px_4px_rgba(11,37,69,0.04)]"
            role="tablist"
            aria-label="Jenis Laporan"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rawat-inap'}
              onClick={() => setActiveTab('rawat-inap')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'rawat-inap'
                  ? 'bg-[#0B2545] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B2545]'
              }`}
            >
              Rekapitulasi Rawat Inap ({rawatInapList.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'keluhan'}
              onClick={() => setActiveTab('keluhan')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'keluhan'
                  ? 'bg-[#0B2545] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B2545]'
              }`}
            >
              Riwayat Keluhan Pasien ({totalSavedComplaints})
            </button>
          </div>
        </div>

        {/* Filter Tanggal, Pencarian Nama/NIK, & Status */}
        <div className="no-print rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(11,37,69,0.06)]">
          <div className="flex flex-wrap items-end gap-4">
            {activeTab === 'keluhan' && (
              <div className="w-full sm:w-72">
                <label
                  htmlFor="searchKeluhanInput"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Cari Nama Pasien atau NIK
                </label>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="searchKeluhanInput"
                    type="text"
                    value={searchKeluhan}
                    onChange={(e) => setSearchKeluhan(e.target.value)}
                    placeholder="Ketik nama pasien atau NIK..."
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>
            )}

            <div className="w-full sm:w-48">
              <label
                htmlFor="filterTanggalMulai"
                className="block text-xs font-semibold text-slate-700"
              >
                Dari Tanggal Masuk
              </label>
              <input
                id="filterTanggalMulai"
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="w-full sm:w-48">
              <label
                htmlFor="filterTanggalSelesai"
                className="block text-xs font-semibold text-slate-700"
              >
                Sampai Tanggal Masuk
              </label>
              <input
                id="filterTanggalSelesai"
                type="date"
                value={tanggalSelesai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            {activeTab === 'rawat-inap' && (
              <div className="w-full sm:w-44">
                <label
                  htmlFor="filterStatusLaporan"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Status Pasien
                </label>
                <select
                  id="filterStatusLaporan"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as StatusFilter)
                  }
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  <option value="semua">Semua Status</option>
                  <option value="aktif">Masih Dirawat</option>
                  <option value="keluar">Sudah Keluar</option>
                </select>
              </div>
            )}

            {(tanggalMulai ||
              tanggalSelesai ||
              statusFilter !== 'semua' ||
              searchKeluhan.trim() !== '') && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>

          {invalidDateRange && (
            <p className="mt-3 text-xs font-medium text-red-600">
              Rentang tanggal tidak valid: tanggal awal tidak boleh melebihi tanggal akhir.
            </p>
          )}
        </div>

        {/* Konten Tab 1: Rekapitulasi Rawat Inap */}
        {activeTab === 'rawat-inap' && (
          <div className="print-container overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_2px_10px_-3px_rgba(11,37,69,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-4">
              <h3 className="text-base font-bold text-[#0B2545]">
                Rekapitulasi Rawat Inap
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                <span>
                  Total: <strong className="text-[#0B2545]">{filteredData.length}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Masih Dirawat:{' '}
                  <strong className="text-[#0284C7]">{masihDirawatCount}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Sudah Keluar:{' '}
                  <strong className="text-emerald-700">{sudahKeluarCount}</strong>
                </span>
              </div>
            </div>

            {filteredData.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {invalidDateRange
                    ? 'Rentang tanggal tidak valid.'
                    : 'Tidak ada data rawat inap pada filter yang dipilih.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Ubah atau reset filter untuk melihat seluruh data laporan.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                      <th className="px-5 py-3.5">No.</th>
                      <th className="px-5 py-3.5">Nama Pasien</th>
                      <th className="px-5 py-3.5">Jenis Kelamin</th>
                      <th className="px-5 py-3.5">Kamar</th>
                      <th className="px-5 py-3.5">Tempat Tidur</th>
                      <th className="px-5 py-3.5">Tanggal Masuk</th>
                      <th className="px-5 py-3.5">Tanggal Keluar</th>
                      <th className="px-5 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {filteredData.map((item, idx) => {
                      const pasien = resolvePasien(item);
                      const dirawat = isSedangDirawat(item.tanggalKeluar);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-sky-50/50 transition-colors"
                        >
                          <td className="px-5 py-4 text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-5 py-4 font-semibold text-slate-900">
                            {pasien.nama}
                          </td>
                          <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                            {pasien.jenisKelamin}
                          </td>
                          <td className="px-5 py-4 text-slate-700 whitespace-nowrap">
                            {resolveKamar(item)}
                          </td>
                          <td className="px-5 py-4 font-mono text-xs font-medium text-[#0B2545] tabular-nums whitespace-nowrap">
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
        )}

        {/* Konten Tab 2: Riwayat Keluhan Pasien */}
        {activeTab === 'keluhan' && (
          <div className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_2px_10px_-3px_rgba(11,37,69,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#0B2545]">
                  Riwayat Keluhan Pasien
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Menampilkan riwayat keluhan dan diagnosis berdasarkan data rawat inap yang benar-benar tersimpan.
                </p>
              </div>
              <p className="text-xs font-medium text-slate-500 tabular-nums">
                Menampilkan {filteredKeluhanData.length} dari {totalSavedComplaints} riwayat
              </p>
            </div>

            {filteredKeluhanData.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-700">
                  {invalidDateRange
                    ? 'Rentang tanggal tidak valid.'
                    : totalSavedComplaints === 0
                    ? 'Belum ada riwayat keluhan pasien yang tersimpan.'
                    : 'Tidak ada riwayat keluhan yang sesuai dengan pencarian atau periode tanggal.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {totalSavedComplaints === 0
                    ? 'Catat keluhan pasien saat menambahkan atau mengedit data di menu Data Rawat Inap.'
                    : 'Ubah kata kunci nama/NIK atau reset filter tanggal untuk melihat data lainnya.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
                      <th className="px-5 py-3.5">No.</th>
                      <th className="px-5 py-3.5">Tanggal Masuk</th>
                      <th className="px-5 py-3.5">Nama Pasien</th>
                      <th className="px-5 py-3.5">NIK</th>
                      <th className="px-5 py-3.5">Keluhan</th>
                      <th className="px-5 py-3.5">Diagnosis</th>
                      <th className="px-5 py-3.5">Kamar</th>
                      <th className="px-5 py-3.5">Tanggal Keluar</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80">
                    {filteredKeluhanData.map((item, idx) => {
                      const pasien = resolvePasien(item);
                      const dirawat = isSedangDirawat(item.tanggalKeluar);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-sky-50/50 transition-colors"
                        >
                          <td className="px-5 py-4 text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatTanggalId(item.tanggalMasuk)}
                          </td>
                          <td className="px-5 py-4 font-semibold text-slate-900 whitespace-nowrap">
                            {pasien.nama}
                          </td>
                          <td className="px-5 py-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {maskNik(pasien.nik)}
                          </td>
                          <td className="px-5 py-4 max-w-xs text-slate-800">
                            <p className="line-clamp-2">
                              {item.keluhan?.trim() || '-'}
                            </p>
                          </td>
                          <td className="px-5 py-4 max-w-[180px] text-slate-700">
                            <p className="line-clamp-2">
                              {item.diagnosis?.trim() || '-'}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-slate-700 whitespace-nowrap">
                            {resolveKamar(item)} · Bed {item.nomorBed}
                          </td>
                          <td className="px-5 py-4 tabular-nums whitespace-nowrap">
                            {dirawat ? (
                              <span className="text-xs font-semibold text-[#0284C7]">
                                Masih Dirawat
                              </span>
                            ) : (
                              <span className="text-slate-600">
                                {formatTanggalId(item.tanggalKeluar)}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDetailKeluhan(item)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-sky-100 transition-colors"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Detail</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Detail Riwayat Keluhan Pasien */}
      {detailKeluhan && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-keluhan-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
              <div>
                <h3
                  id="detail-keluhan-title"
                  className="text-base font-bold text-[#0B2545]"
                >
                  Detail Riwayat Keluhan Pasien
                </h3>
                <p className="text-xs text-slate-500">
                  {resolvePasien(detailKeluhan).nama} · NIK{' '}
                  {maskNik(resolvePasien(detailKeluhan).nik)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailKeluhan(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors"
                aria-label="Tutup detail keluhan"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 p-6 text-sm">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Nama Pasien</p>
                  <p className="mt-1 font-semibold text-slate-900">
                    {resolvePasien(detailKeluhan).nama}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    NIK (Disamarkan)
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    {maskNik(resolvePasien(detailKeluhan).nik)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Jenis Kelamin</p>
                  <p className="mt-1 text-slate-800">
                    {resolvePasien(detailKeluhan).jenisKelamin}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Kamar &amp; Bed</p>
                  <p className="mt-1 font-medium text-slate-800">
                    {resolveKamar(detailKeluhan)} · Bed {detailKeluhan.nomorBed}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Tanggal Masuk</p>
                  <p className="mt-1 text-slate-800 tabular-nums">
                    {formatTanggalId(detailKeluhan.tanggalMasuk)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Tanggal Keluar</p>
                  <p className="mt-1 tabular-nums">
                    {isSedangDirawat(detailKeluhan.tanggalKeluar) ? (
                      <span className="font-semibold text-[#0284C7]">
                        Masih Dirawat
                      </span>
                    ) : (
                      <span className="text-slate-800">
                        {formatTanggalId(detailKeluhan.tanggalKeluar)}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-4 border-t border-slate-200 pt-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Keluhan Pasien
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-900">
                    {detailKeluhan.keluhan?.trim() || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500">Diagnosis</p>
                  <p className="mt-1 leading-relaxed text-slate-900">
                    {detailKeluhan.diagnosis?.trim() || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    Catatan Tambahan
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-700 whitespace-pre-line">
                    {detailKeluhan.catatanTambahan?.trim() || '-'}
                  </p>
                </div>
              </div>

              {detailPatientHistory.length > 1 && (
                <div className="border-t border-slate-200 pt-4">
                  <p className="text-xs font-bold text-[#0B2545]">
                    Semua Riwayat Keluhan Pasien Ini ({detailPatientHistory.length} Kunjungan)
                  </p>
                  <div className="mt-3 divide-y divide-slate-200/80 rounded-xl border border-slate-200/80">
                    {detailPatientHistory.map((visit) => {
                      const isCurrent = visit.id === detailKeluhan.id;
                      return (
                        <button
                          key={visit.id}
                          type="button"
                          onClick={() => setDetailKeluhan(visit)}
                          className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors ${
                            isCurrent
                              ? 'bg-sky-50/80'
                              : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0B2545] tabular-nums">
                              Masuk: {formatTanggalId(visit.tanggalMasuk)} ·{' '}
                              {resolveKamar(visit)} (Bed {visit.nomorBed})
                            </p>
                            <p className="mt-1 text-xs text-slate-700 line-clamp-1">
                              Keluhan: {visit.keluhan?.trim() || '-'}
                            </p>
                            {visit.diagnosis?.trim() && (
                              <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                                Diagnosis: {visit.diagnosis}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[#0284C7]">
                            {isCurrent ? 'Sedang Dibuka' : 'Lihat'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setDetailKeluhan(null)}
                  className="rounded-xl bg-[#0B2545] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#133A6B] transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Cetak Laporan */}
      {isPrintPreviewOpen && (
        <div
          className="print-modal-wrapper fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-preview-title"
        >
          <div className="print-modal-sheet flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <h3
                  id="print-preview-title"
                  className="text-base font-bold text-[#0B2545]"
                >
                  Pratinjau Cetak Laporan
                </h3>
                <p className="text-xs text-slate-500">
                  Mencakup Rekapitulasi Rawat Inap dan Riwayat Keluhan Pasien.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-[#0B2545] hover:bg-sky-100 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleTriggerBrowserPrint}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B2545] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#133A6B] transition-colors whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintPreviewOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
                  aria-label="Tutup pratinjau cetak"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {printNotice && (
              <div className="no-print border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs font-medium text-amber-800">
                {printNotice}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
              <div className="border-b-2 border-[#0B2545] pb-4">
                <h2 className="text-lg font-bold text-[#0B2545]">
                  UPTD PUSKESMAS PASI MALI
                </h2>
                <p className="text-sm font-semibold text-slate-800">
                  Laporan Data Rawat Inap &amp; Riwayat Keluhan Pasien
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                  <span>Periode Tanggal Masuk: {periodeLabel}</span>
                  <span>
                    Rawat Inap: {filteredData.length} · Masih Dirawat:{' '}
                    {masihDirawatCount} · Sudah Keluar: {sudahKeluarCount} ·
                    Riwayat Keluhan: {filteredKeluhanData.length}
                  </span>
                </div>
              </div>

              {/* Bagian 1: Rekapitulasi Rawat Inap */}
              <div>
                <h3 className="mb-3 text-sm font-bold text-[#0B2545]">
                  1. Rekapitulasi Data Rawat Inap
                </h3>
                {filteredData.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-600">
                    Tidak ada data rawat inap pada periode yang dipilih.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#0B2545] text-white">
                          <th className="border border-slate-300 px-3 py-2">No.</th>
                          <th className="border border-slate-300 px-3 py-2">
                            Nama Pasien
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Jenis Kelamin
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Kamar
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Tempat Tidur
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Tanggal Masuk
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Tanggal Keluar
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredData.map((item, idx) => {
                          const pasien = resolvePasien(item);
                          const dirawat = isSedangDirawat(item.tanggalKeluar);
                          return (
                            <tr
                              key={item.id}
                              className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                            >
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 font-medium text-slate-900">
                                {pasien.nama}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {pasien.jenisKelamin}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {resolveKamar(item)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                Bed {item.nomorBed}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {formatTanggalId(item.tanggalMasuk)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {dirawat
                                  ? '-'
                                  : formatTanggalId(item.tanggalKeluar)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {dirawat ? 'Masih Dirawat' : 'Sudah Keluar'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Bagian 2: Riwayat Keluhan Pasien */}
              <div>
                <h3 className="mb-3 text-sm font-bold text-[#0B2545]">
                  2. Riwayat Keluhan Pasien
                </h3>
                {filteredKeluhanData.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-600">
                    Belum ada riwayat keluhan pasien yang tersimpan pada periode ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-[#0B2545] text-white">
                          <th className="border border-slate-300 px-3 py-2">No.</th>
                          <th className="border border-slate-300 px-3 py-2">
                            Tanggal Masuk
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Nama Pasien
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            NIK
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Keluhan
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Diagnosis
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Catatan Tambahan
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Kamar
                          </th>
                          <th className="border border-slate-300 px-3 py-2">
                            Tanggal Keluar
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredKeluhanData.map((item, idx) => {
                          const pasien = resolvePasien(item);
                          const dirawat = isSedangDirawat(item.tanggalKeluar);
                          return (
                            <tr
                              key={item.id}
                              className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                            >
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums whitespace-nowrap">
                                {formatTanggalId(item.tanggalMasuk)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 font-medium text-slate-900">
                                {pasien.nama}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                                {maskNik(pasien.nik)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {item.keluhan?.trim() || '-'}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {item.diagnosis?.trim() || '-'}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {item.catatanTambahan?.trim() || '-'}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 whitespace-nowrap">
                                {resolveKamar(item)} · Bed {item.nomorBed}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums whitespace-nowrap">
                                {dirawat
                                  ? 'Masih Dirawat'
                                  : formatTanggalId(item.tanggalKeluar)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="mt-8 flex items-start justify-between text-xs text-slate-600">
                <span>Dicetak pada: {formatTanggalId(getTodayIso())}</span>
                <div className="text-right">
                  <p>Petugas UPTD Puskesmas Pasi Mali</p>
                  <div className="mt-12 border-t border-slate-400 pt-1 text-slate-500">
                    Tanda Tangan &amp; Nama Terang
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
