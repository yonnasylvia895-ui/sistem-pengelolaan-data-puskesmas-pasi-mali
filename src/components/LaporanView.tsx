import React, { useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, X } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Kamar, Pasien, RawatInap } from '../types';
import { formatTanggalId, getTodayIso, isSedangDirawat } from '../utils/format';

interface LaporanViewProps {
  rawatInapList: RawatInap[];
  pasienList: Pasien[];
  kamarList: Kamar[];
}

type StatusFilter = 'semua' | 'aktif' | 'keluar';

export function LaporanView({
  rawatInapList,
  pasienList,
  kamarList,
}: LaporanViewProps) {
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [printNotice, setPrintNotice] = useState('');

  const invalidDateRange =
    Boolean(tanggalMulai && tanggalSelesai && tanggalMulai > tanggalSelesai);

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

  const masihDirawatCount = filteredData.filter((item) =>
    isSedangDirawat(item.tanggalKeluar)
  ).length;
  const sudahKeluarCount = filteredData.length - masihDirawatCount;

  const resolvePasien = (item: RawatInap) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    return {
      nama: found ? found.nama : item.pasienNamaFallback || 'Pasien tidak ditemukan',
      jenisKelamin: found
        ? found.jenisKelamin
        : item.pasienJenisKelaminFallback || '-',
    };
  };

  const resolveKamar = (item: RawatInap) => {
    const found = kamarList.find((k) => k.id === item.kamarId);
    return found ? found.namaKamar : item.kamarNamaFallback || 'Kamar tidak ditemukan';
  };

  const handleReset = () => {
    setTanggalMulai('');
    setTanggalSelesai('');
    setStatusFilter('semua');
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
    doc.text('PUSKESMAS PASI MALI', 14, 16);

    doc.setFontSize(11);
    doc.setTextColor(30, 41, 59);
    doc.text('Laporan Data Rawat Inap Pasien', 14, 22);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Periode Tanggal Masuk: ${periodeLabel}`, 14, 28);
    doc.text(
      `Total: ${filteredData.length} · Masih Dirawat: ${masihDirawatCount} · Sudah Keluar: ${sudahKeluarCount}`,
      14,
      33.5
    );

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
      startY: 38,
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
        fontSize: 9,
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [15, 23, 42],
      },
      alternateRowStyles: {
        fillColor: [240, 247, 252],
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        4: { cellWidth: 26 },
      },
      margin: { left: 14, right: 14 },
    });

    const finalY =
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable
        ?.finalY || 120;
    const footerY = Math.min(finalY + 14, 185);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Dicetak pada: ${formatTanggalId(getTodayIso())}`,
      14,
      footerY
    );
    doc.text('Petugas Puskesmas Pasi Mali', 230, footerY);

    doc.save(`Laporan-Rawat-Inap-Puskesmas-Pasi-Mali-${getTodayIso()}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className={isPrintPreviewOpen ? 'no-print space-y-6' : 'space-y-6'}>
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0B2545] sm:text-2xl">
              Laporan Rawat Inap
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Saring laporan berdasarkan tanggal masuk atau status, lalu cetak atau unduh PDF.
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

        {/* Filter Tanggal & Status */}
        <div className="no-print rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(11,37,69,0.06)]">
          <div className="flex flex-wrap items-end gap-4">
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

            {(tanggalMulai || tanggalSelesai || statusFilter !== 'semua') && (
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

        {/* Area Tabel Laporan */}
        <div className="print-container overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_2px_10px_-3px_rgba(11,37,69,0.06)]">
          <div className="hidden print-only border-b-2 border-[#0B2545] pb-4 mb-4">
            <h1 className="text-lg font-bold text-[#0B2545]">
              PUSKESMAS PASI MALI
            </h1>
            <p className="text-sm font-semibold text-slate-800">
              Laporan Data Rawat Inap Pasien
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              Periode Tanggal Masuk: {periodeLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-4">
            <h3 className="text-base font-bold text-[#0B2545]">
              Rekapitulasi Rawat Inap
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
              <span>Total: <strong className="text-[#0B2545]">{filteredData.length}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Masih Dirawat: <strong className="text-[#0284C7]">{masihDirawatCount}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Sudah Keluar: <strong className="text-emerald-700">{sudahKeluarCount}</strong></span>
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
      </div>

      {/* Modal Pratinjau Cetak Laporan */}
      {isPrintPreviewOpen && (
        <div
          className="print-modal-wrapper fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-preview-title"
        >
          <div className="print-modal-sheet flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <h3
                  id="print-preview-title"
                  className="text-base font-bold text-[#0B2545]"
                >
                  Pratinjau Cetak Laporan
                </h3>
                <p className="text-xs text-slate-500">
                  Cetak langsung melalui printer atau unduh sebagai file PDF siap cetak.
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

            <div className="flex-1 overflow-y-auto p-6 sm:p-8">
              <div className="border-b-2 border-[#0B2545] pb-4 mb-5">
                <h2 className="text-lg font-bold text-[#0B2545]">
                  PUSKESMAS PASI MALI
                </h2>
                <p className="text-sm font-semibold text-slate-800">
                  Laporan Data Rawat Inap Pasien
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                  <span>Periode Tanggal Masuk: {periodeLabel}</span>
                  <span>
                    Total: {filteredData.length} · Masih Dirawat:{' '}
                    {masihDirawatCount} · Sudah Keluar: {sudahKeluarCount}
                  </span>
                </div>
              </div>

              {filteredData.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-600">
                  Tidak ada data rawat inap pada periode yang dipilih.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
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

              <div className="mt-8 flex items-start justify-between text-xs text-slate-600">
                <span>Dicetak pada: {formatTanggalId(getTodayIso())}</span>
                <div className="text-right">
                  <p>Petugas Puskesmas Pasi Mali</p>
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
