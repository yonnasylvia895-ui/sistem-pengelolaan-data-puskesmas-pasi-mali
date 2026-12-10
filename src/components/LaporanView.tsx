import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Kamar, ObatPasien, Pasien, RawatInap } from '../types';
import {
  formatTanggalId,
  formatUmur,
  getTodayIso,
  isSedangDirawat,
  maskNik,
  resolveUmurPasien,
} from '../utils/format';

interface LaporanViewProps {
  rawatInapList: RawatInap[];
  pasienList: Pasien[];
  kamarList: Kamar[];
  obatPasienList?: ObatPasien[];
}

type StatusFilter = 'semua' | 'aktif' | 'keluar';
type LaporanTab = 'rawat-inap' | 'keluhan';

export function LaporanView({
  rawatInapList,
  pasienList,
  kamarList,
  obatPasienList = [],
}: LaporanViewProps) {
  const [activeTab, setActiveTab] = useState<LaporanTab>('rawat-inap');
  const [filterTanggalMasuk, setFilterTanggalMasuk] = useState('');
  const [filterTanggalKeluar, setFilterTanggalKeluar] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [searchKeluhan, setSearchKeluhan] = useState('');
  const [detailKeluhan, setDetailKeluhan] = useState<RawatInap | null>(null);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);
  const [printNotice, setPrintNotice] = useState('');

  const invalidDateRange = Boolean(
    filterTanggalMasuk &&
      filterTanggalKeluar &&
      filterTanggalMasuk > filterTanggalKeluar
  );

  const resolvePasien = (item: RawatInap) => {
    const found = pasienList.find((p) => p.id === item.pasienId);
    const umur =
      typeof item.umur === 'number' && !Number.isNaN(item.umur)
        ? item.umur
        : resolveUmurPasien(found);

    return {
      nama: found
        ? found.nama
        : item.pasienNamaFallback || 'Pasien tidak ditemukan',
      nik: found?.nik || item.pasienNikFallback || '',
      jenisKelamin: found
        ? found.jenisKelamin
        : item.pasienJenisKelaminFallback || '-',
      umur,
    };
  };

  const resolveKamar = (item: RawatInap) => {
    const found = kamarList.find((k) => k.id === item.kamarId);
    return found
      ? found.namaKamar
      : item.kamarNamaFallback || 'Kamar tidak ditemukan';
  };

  const formatVitalsRingkas = (item: RawatInap): string => {
    const parts: string[] = [];
    if (item.tensiDarah?.trim()) parts.push(`TD ${item.tensiDarah.trim()}`);
    if (item.beratBadan?.trim()) parts.push(`BB ${item.beratBadan.trim()} kg`);
    if (item.tinggiBadan?.trim()) parts.push(`TB ${item.tinggiBadan.trim()} cm`);
    return parts.length > 0 ? parts.join(' · ') : '-';
  };

  const hasSavedComplaint = (item: RawatInap) =>
    Boolean(
      item.keluhan?.trim() ||
        item.diagnosis?.trim() ||
        item.catatanTambahan?.trim() ||
        item.riwayatPenyakit?.trim()
    );

  const matchesDateFilters = (item: RawatInap) => {
    if (filterTanggalMasuk && item.tanggalMasuk < filterTanggalMasuk) {
      return false;
    }
    if (
      filterTanggalKeluar &&
      (!item.tanggalKeluar || item.tanggalKeluar > filterTanggalKeluar)
    ) {
      return false;
    }
    return true;
  };

  const filteredData = useMemo(() => {
    if (invalidDateRange) return [];
    return [...rawatInapList]
      .filter((item) => {
        if (!matchesDateFilters(item)) return false;
        const aktif = isSedangDirawat(item.tanggalKeluar);
        if (statusFilter === 'aktif' && !aktif) return false;
        if (statusFilter === 'keluar' && aktif) return false;
        return true;
      })
      .sort((a, b) => b.tanggalMasuk.localeCompare(a.tanggalMasuk));
  }, [
    rawatInapList,
    filterTanggalMasuk,
    filterTanggalKeluar,
    statusFilter,
    invalidDateRange,
  ]);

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
        if (!matchesDateFilters(item)) return false;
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
    filterTanggalMasuk,
    filterTanggalKeluar,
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
    setFilterTanggalMasuk('');
    setFilterTanggalKeluar('');
    setStatusFilter('semua');
    setSearchKeluhan('');
  };

  const periodeLabel = useMemo(() => {
    if (filterTanggalMasuk && filterTanggalKeluar) {
      return `Masuk ${formatTanggalId(filterTanggalMasuk)} s/d Keluar ${formatTanggalId(filterTanggalKeluar)}`;
    }
    if (filterTanggalMasuk) {
      return `Tanggal Masuk mulai ${formatTanggalId(filterTanggalMasuk)}`;
    }
    if (filterTanggalKeluar) {
      return `Tanggal Keluar s/d ${formatTanggalId(filterTanggalKeluar)}`;
    }
    return 'Semua Tanggal';
  }, [filterTanggalMasuk, filterTanggalKeluar]);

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
          'Dialog cetak browser dibatasi oleh tampilan pratinjau. Gunakan tombol Unduh PDF atau Export Excel untuk menyimpan laporan.'
        );
      }
    }, 300);
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const statusLabel =
      statusFilter === 'aktif'
        ? 'Masih Dirawat'
        : statusFilter === 'keluar'
        ? 'Sudah Keluar'
        : 'Semua Status';

    // Sheet 1: Data Pasien Rawat Inap (mengikuti filter tanggal & status)
    const rawatInapHeader = [
      'No.',
      'Nama Pasien',
      'NIK (Disamarkan)',
      'Jenis Kelamin',
      'Umur (Tahun)',
      'Kamar',
      'Tempat Tidur',
      'Tensi Darah',
      'Berat Badan (kg)',
      'Tinggi Badan (cm)',
      'Riwayat Penyakit',
      'Keluhan Pasien',
      'Diagnosis',
      'Catatan Tambahan',
      'Tanggal Masuk',
      'Tanggal Keluar',
      'Status',
    ];

    const rawatInapRows = filteredData.map((item, idx) => {
      const pasien = resolvePasien(item);
      const dirawat = isSedangDirawat(item.tanggalKeluar);
      return [
        idx + 1,
        pasien.nama,
        maskNik(pasien.nik),
        pasien.jenisKelamin,
        pasien.umur !== undefined ? pasien.umur : '-',
        resolveKamar(item),
        `Bed ${item.nomorBed}`,
        item.tensiDarah?.trim() || '-',
        item.beratBadan?.trim() || '-',
        item.tinggiBadan?.trim() || '-',
        item.riwayatPenyakit?.trim() || '-',
        item.keluhan?.trim() || '-',
        item.diagnosis?.trim() || '-',
        item.catatanTambahan?.trim() || '-',
        formatTanggalId(item.tanggalMasuk),
        dirawat ? '-' : formatTanggalId(item.tanggalKeluar),
        dirawat ? 'Masih Dirawat' : 'Sudah Keluar',
      ];
    });

    const sheet1Data = [
      ['UPTD PUSKESMAS PASI MALI'],
      ['Laporan Data Pasien Rawat Inap'],
      [`Periode: ${periodeLabel} | Status: ${statusLabel}`],
      [`Diekspor pada: ${formatTanggalId(getTodayIso())}`],
      [],
      rawatInapHeader,
      ...(rawatInapRows.length > 0
        ? rawatInapRows
        : [['-', 'Tidak ada data pasien rawat inap pada filter yang dipilih.']]),
    ];

    const ws1 = XLSX.utils.aoa_to_sheet(sheet1Data);
    ws1['!cols'] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 20 },
      { wch: 15 },
      { wch: 13 },
      { wch: 16 },
      { wch: 14 },
      { wch: 15 },
      { wch: 16 },
      { wch: 16 },
      { wch: 26 },
      { wch: 30 },
      { wch: 24 },
      { wch: 28 },
      { wch: 16 },
      { wch: 16 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, ws1, 'Data Pasien Rawat Inap');

    // Sheet 2: Riwayat Keluhan Pasien (mengikuti filter tanggal & pencarian nama/NIK)
    const keluhanHeader = [
      'No.',
      'Tanggal Masuk',
      'Nama Pasien',
      'NIK (Disamarkan)',
      'Jenis Kelamin',
      'Umur (Tahun)',
      'Tensi Darah',
      'Berat Badan (kg)',
      'Tinggi Badan (cm)',
      'Riwayat Penyakit',
      'Keluhan Pasien',
      'Diagnosis',
      'Catatan Tambahan',
      'Kamar',
      'Tempat Tidur',
      'Tanggal Keluar',
      'Status',
    ];

    const keluhanRows = filteredKeluhanData.map((item, idx) => {
      const pasien = resolvePasien(item);
      const dirawat = isSedangDirawat(item.tanggalKeluar);
      return [
        idx + 1,
        formatTanggalId(item.tanggalMasuk),
        pasien.nama,
        maskNik(pasien.nik),
        pasien.jenisKelamin,
        pasien.umur !== undefined ? pasien.umur : '-',
        item.tensiDarah?.trim() || '-',
        item.beratBadan?.trim() || '-',
        item.tinggiBadan?.trim() || '-',
        item.riwayatPenyakit?.trim() || '-',
        item.keluhan?.trim() || '-',
        item.diagnosis?.trim() || '-',
        item.catatanTambahan?.trim() || '-',
        resolveKamar(item),
        `Bed ${item.nomorBed}`,
        dirawat ? '-' : formatTanggalId(item.tanggalKeluar),
        dirawat ? 'Masih Dirawat' : 'Sudah Keluar',
      ];
    });

    const sheet2Data = [
      ['UPTD PUSKESMAS PASI MALI'],
      ['Laporan Riwayat Keluhan Pasien Rawat Inap'],
      [
        `Periode: ${periodeLabel}${
          searchKeluhan.trim() ? ` | Pencarian: "${searchKeluhan.trim()}"` : ''
        }`,
      ],
      [`Diekspor pada: ${formatTanggalId(getTodayIso())}`],
      [],
      keluhanHeader,
      ...(keluhanRows.length > 0
        ? keluhanRows
        : [
            [
              '-',
              '-',
              'Belum ada riwayat keluhan pasien pada filter yang dipilih.',
            ],
          ]),
    ];

    const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
    ws2['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 24 },
      { wch: 20 },
      { wch: 15 },
      { wch: 13 },
      { wch: 15 },
      { wch: 16 },
      { wch: 16 },
      { wch: 26 },
      { wch: 30 },
      { wch: 24 },
      { wch: 28 },
      { wch: 16 },
      { wch: 14 },
      { wch: 16 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, ws2, 'Riwayat Keluhan Pasien');

    // Sheet 3: Obat Pasien (terhubung dengan kunjungan rawat inap yang sesuai filter)
    const matchingAdmissionIds = new Set(filteredData.map((ri) => ri.id));
    const filteredObatRows = obatPasienList.filter((obat) =>
      matchingAdmissionIds.has(obat.rawatInapId)
    );

    const obatHeader = [
      'No.',
      'Nama Pasien',
      'NIK (Disamarkan)',
      'Kamar & Bed',
      'Nama Obat',
      'Dosis (Resep Dokter)',
      'Jumlah Obat',
      'Aturan Pemakaian',
      'Waktu Pemberian',
      'Tanggal Pemberian',
      'Status Pemberian',
      'Catatan Tambahan',
    ];

    const obatExcelRows = filteredObatRows.map((obat, idx) => {
      const pFound = pasienList.find((p) => p.id === obat.pasienId);
      const riFound = rawatInapList.find((ri) => ri.id === obat.rawatInapId);
      const namaPasien =
        pFound?.nama || obat.pasienNamaFallback || 'Pasien tidak ditemukan';
      const nikPasien = pFound?.nik || obat.pasienNikFallback || '';
      const kamarInfo = riFound
        ? `${resolveKamar(riFound)} · Bed ${riFound.nomorBed}`
        : `${obat.kamarNamaFallback || 'Kamar'}${
            obat.nomorBedFallback ? ` · Bed ${obat.nomorBedFallback}` : ''
          }`;
      return [
        idx + 1,
        namaPasien,
        maskNik(nikPasien),
        kamarInfo,
        obat.namaObat,
        obat.dosis,
        obat.jumlah,
        obat.aturanPakai,
        obat.waktuPemberian,
        formatTanggalId(obat.tanggalPemberian),
        obat.status,
        obat.catatanTambahan?.trim() || '-',
      ];
    });

    const sheet3Data = [
      ['UPTD PUSKESMAS PASI MALI'],
      ['Laporan Catatan Obat Pasien Rawat Inap'],
      [`Periode: ${periodeLabel} | Status Rawat Inap: ${statusLabel}`],
      [`Diekspor pada: ${formatTanggalId(getTodayIso())}`],
      [],
      obatHeader,
      ...(obatExcelRows.length > 0
        ? obatExcelRows
        : [
            [
              '-',
              'Belum ada catatan obat pasien pada filter yang dipilih.',
            ],
          ]),
    ];

    const ws3 = XLSX.utils.aoa_to_sheet(sheet3Data);
    ws3['!cols'] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 20 },
      { wch: 22 },
      { wch: 24 },
      { wch: 22 },
      { wch: 16 },
      { wch: 26 },
      { wch: 20 },
      { wch: 18 },
      { wch: 18 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, ws3, 'Obat Pasien');

    XLSX.writeFile(
      wb,
      `Laporan-Pasien-Rawat-Inap-Puskesmas-Pasi-Mali-${getTodayIso()}.xlsx`
    );
  };

  const handleDownloadPdf = () => {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(6, 95, 70);
    doc.text('UPTD PUSKESMAS PASI MALI', 14, 16);

    doc.setFontSize(11);
    doc.setTextColor(15, 41, 66);
    doc.text('Laporan Data Pasien Rawat Inap & Riwayat Keluhan', 14, 22);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Periode Filter: ${periodeLabel}`, 14, 28);
    doc.text(
      `Rawat Inap: ${filteredData.length} (Masih Dirawat: ${masihDirawatCount}, Sudah Keluar: ${sudahKeluarCount}) · Riwayat Keluhan: ${filteredKeluhanData.length}`,
      14,
      33.5
    );

    // 1. Tabel Rekapitulasi Data Pasien Rawat Inap
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(6, 95, 70);
    doc.text('1. Rekapitulasi Data Pasien Rawat Inap', 14, 41);

    const rows = filteredData.map((item, idx) => {
      const pasien = resolvePasien(item);
      const dirawat = isSedangDirawat(item.tanggalKeluar);
      return [
        String(idx + 1),
        pasien.nama,
        pasien.jenisKelamin,
        formatUmur(pasien.umur),
        `${resolveKamar(item)} (Bed ${item.nomorBed})`,
        formatVitalsRingkas(item),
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
          'Umur',
          'Kamar & Bed',
          'Pemeriksaan Fisik',
          'Tanggal Masuk',
          'Tanggal Keluar',
          'Status',
        ],
      ],
      body:
        rows.length > 0
          ? rows
          : [
              [
                '-',
                'Tidak ada data pasien rawat inap pada filter ini',
                '',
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
        fillColor: [5, 150, 105],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [15, 23, 42],
      },
      alternateRowStyles: {
        fillColor: [242, 251, 246],
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        3: { cellWidth: 20 },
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
    doc.setTextColor(6, 95, 70);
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
        formatUmur(pasien.umur),
        item.riwayatPenyakit?.trim() || '-',
        item.keluhan?.trim() || '-',
        item.diagnosis?.trim() || '-',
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
          'Umur',
          'Riwayat Penyakit',
          'Keluhan Pasien',
          'Diagnosis',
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
                'Belum ada riwayat keluhan pasien yang tersimpan pada filter ini',
                '',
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
        fillColor: [5, 150, 105],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 7.5,
        textColor: [15, 23, 42],
      },
      alternateRowStyles: {
        fillColor: [242, 251, 246],
      },
      columnStyles: {
        0: { cellWidth: 9, halign: 'center' },
        1: { cellWidth: 22 },
        3: { cellWidth: 28 },
        4: { cellWidth: 18 },
        8: { cellWidth: 28 },
        9: { cellWidth: 22 },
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

    doc.save(`Laporan-Pasien-Rawat-Inap-Puskesmas-Pasi-Mali-${getTodayIso()}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div className={isPrintPreviewOpen ? 'no-print space-y-6' : 'space-y-6'}>
        <div className="no-print flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0F2942] sm:text-2xl">
              Laporan Data Pasien Rawat Inap &amp; Riwayat Keluhan
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Pantau rekapitulasi rawat inap dan riwayat keluhan pasien berdasarkan tanggal masuk, tanggal keluar, nama, atau NIK.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#F2FBF6] px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-[#0F2942] hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              <span>Unduh PDF</span>
            </button>

            <button
              type="button"
              onClick={handleOpenPrintPreview}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {/* Tab Navigasi Laporan */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-emerald-200/80 bg-[#F2FBF6] p-1"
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
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white/70 hover:text-emerald-900'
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
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white/70 hover:text-emerald-900'
              }`}
            >
              Riwayat Keluhan Pasien ({totalSavedComplaints})
            </button>
          </div>
        </div>

        {/* Filter Tanggal Masuk, Tanggal Keluar, Pencarian Nama/NIK, & Status */}
        <div className="no-print rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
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
                    className="w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            )}

            <div className="w-full sm:w-48">
              <label
                htmlFor="filterTanggalMasuk"
                className="block text-xs font-semibold text-slate-700"
              >
                Tanggal Masuk
              </label>
              <input
                id="filterTanggalMasuk"
                type="date"
                value={filterTanggalMasuk}
                onChange={(e) => setFilterTanggalMasuk(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="w-full sm:w-48">
              <label
                htmlFor="filterTanggalKeluar"
                className="block text-xs font-semibold text-slate-700"
              >
                Tanggal Keluar
              </label>
              <input
                id="filterTanggalKeluar"
                type="date"
                value={filterTanggalKeluar}
                onChange={(e) => setFilterTanggalKeluar(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
                  className="mt-1.5 w-full rounded-xl border border-emerald-200 bg-[#F9FDFB] px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="semua">Semua Status</option>
                  <option value="aktif">Masih Dirawat</option>
                  <option value="keluar">Sudah Keluar</option>
                </select>
              </div>
            )}

            {(filterTanggalMasuk ||
              filterTanggalKeluar ||
              statusFilter !== 'semua' ||
              searchKeluhan.trim() !== '') && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-emerald-50 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>

          {invalidDateRange && (
            <p className="mt-3 text-xs font-medium text-red-600">
              Rentang tanggal tidak valid: Tanggal Keluar tidak boleh lebih awal dari Tanggal Masuk.
            </p>
          )}
        </div>

        {/* Konten Tab 1: Rekapitulasi Data Pasien Rawat Inap */}
        {activeTab === 'rawat-inap' && (
          <div className="print-container overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 px-5 py-4">
              <h3 className="text-base font-bold text-[#0F2942]">
                Rekapitulasi Data Pasien Rawat Inap
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                <span>
                  Total: <strong className="text-[#0F2942]">{filteredData.length}</strong>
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
                    : 'Tidak ada data pasien rawat inap pada filter yang dipilih.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Ubah atau reset filter untuk melihat seluruh data laporan.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                      <th className="px-5 py-3.5">No.</th>
                      <th className="px-5 py-3.5">Nama Pasien</th>
                      <th className="px-5 py-3.5">Jenis Kelamin</th>
                      <th className="px-5 py-3.5">Umur</th>
                      <th className="px-5 py-3.5">Kamar &amp; Bed</th>
                      <th className="px-5 py-3.5">Pemeriksaan Fisik</th>
                      <th className="px-5 py-3.5">Tanggal Masuk</th>
                      <th className="px-5 py-3.5">Tanggal Keluar</th>
                      <th className="px-5 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-100/70">
                    {filteredData.map((item, idx) => {
                      const pasien = resolvePasien(item);
                      const dirawat = isSedangDirawat(item.tanggalKeluar);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-emerald-50/50 transition-colors"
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
                          <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatUmur(pasien.umur)}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-slate-700 font-medium">
                              {resolveKamar(item)}
                            </span>
                            <span className="ml-1.5 font-mono text-xs font-medium text-emerald-800 tabular-nums">
                              · Bed {item.nomorBed}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs text-slate-600 tabular-nums">
                            {formatVitalsRingkas(item)}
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
          <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-[0_2px_10px_-3px_rgba(16,185,129,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#0F2942]">
                  Riwayat Keluhan Pasien
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Menampilkan riwayat keluhan, riwayat penyakit, dan diagnosis berdasarkan data pasien rawat inap yang tersimpan.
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
                    : 'Tidak ada riwayat keluhan yang sesuai dengan pencarian atau filter tanggal.'}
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
                    <tr className="border-b border-emerald-100 bg-[#F4FBF7] text-xs font-semibold text-emerald-900">
                      <th className="px-5 py-3.5">No.</th>
                      <th className="px-5 py-3.5">Tanggal Masuk</th>
                      <th className="px-5 py-3.5">Nama Pasien &amp; NIK</th>
                      <th className="px-5 py-3.5">Umur</th>
                      <th className="px-5 py-3.5">Keluhan</th>
                      <th className="px-5 py-3.5">Diagnosis</th>
                      <th className="px-5 py-3.5">Kamar</th>
                      <th className="px-5 py-3.5">Tanggal Keluar</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-100/70">
                    {filteredKeluhanData.map((item, idx) => {
                      const pasien = resolvePasien(item);
                      const dirawat = isSedangDirawat(item.tanggalKeluar);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-emerald-50/50 transition-colors"
                        >
                          <td className="px-5 py-4 text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatTanggalId(item.tanggalMasuk)}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">
                              {pasien.nama}
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                              {maskNik(pasien.nik)}
                            </p>
                          </td>
                          <td className="px-5 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                            {formatUmur(pasien.umur)}
                          </td>
                          <td className="px-5 py-4 max-w-xs text-slate-800">
                            <p className="line-clamp-2">
                              {item.keluhan?.trim() || '-'}
                            </p>
                            {item.riwayatPenyakit?.trim() && (
                              <p className="mt-0.5 text-xs text-slate-500 truncate">
                                Riwayat: {item.riwayatPenyakit}
                              </p>
                            )}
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
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F2FBF6] px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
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
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-keluhan-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="detail-keluhan-title"
                  className="text-base font-bold text-[#0F2942]"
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
                className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100 hover:text-emerald-900 transition-colors"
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
                  <p className="text-xs font-medium text-slate-500">
                    Jenis Kelamin &amp; Umur
                  </p>
                  <p className="mt-1 text-slate-800 tabular-nums">
                    {resolvePasien(detailKeluhan).jenisKelamin} ·{' '}
                    {formatUmur(resolvePasien(detailKeluhan).umur)}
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

              <div className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-200/80 bg-[#F7FCFA] p-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Tensi Darah</p>
                  <p className="mt-1 font-semibold text-slate-800 tabular-nums">
                    {detailKeluhan.tensiDarah?.trim() || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Berat Badan
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 tabular-nums">
                    {detailKeluhan.beratBadan?.trim()
                      ? `${detailKeluhan.beratBadan.trim()} kg`
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Tinggi Badan
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 tabular-nums">
                    {detailKeluhan.tinggiBadan?.trim()
                      ? `${detailKeluhan.tinggiBadan.trim()} cm`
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
                    {detailKeluhan.riwayatPenyakit?.trim() || '-'}
                  </p>
                </div>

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
                <div className="border-t border-emerald-100 pt-4">
                  <p className="text-xs font-bold text-[#0F2942]">
                    Semua Riwayat Keluhan Pasien Ini ({detailPatientHistory.length} Kunjungan)
                  </p>
                  <div className="mt-3 divide-y divide-emerald-100 rounded-xl border border-emerald-200/80">
                    {detailPatientHistory.map((visit) => {
                      const isCurrent = visit.id === detailKeluhan.id;
                      return (
                        <button
                          key={visit.id}
                          type="button"
                          onClick={() => setDetailKeluhan(visit)}
                          className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors ${
                            isCurrent
                              ? 'bg-[#ECFDF5]'
                              : 'bg-white hover:bg-emerald-50/50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F2942] tabular-nums">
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
                          <span className="shrink-0 text-xs font-semibold text-emerald-700">
                            {isCurrent ? 'Sedang Dibuka' : 'Lihat'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end border-t border-emerald-100 pt-4">
                <button
                  type="button"
                  onClick={() => setDetailKeluhan(null)}
                  className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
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
          className="print-modal-wrapper fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="print-preview-title"
        >
          <div className="print-modal-sheet flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-xl">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-[#F4FBF7] px-6 py-4">
              <div>
                <h3
                  id="print-preview-title"
                  className="text-base font-bold text-[#0F2942]"
                >
                  Pratinjau Cetak Laporan
                </h3>
                <p className="text-xs text-slate-500">
                  Mencakup Rekapitulasi Data Pasien Rawat Inap dan Riwayat Keluhan Pasien.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-[#0F2942] hover:bg-sky-100 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleTriggerBrowserPrint}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Sekarang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintPreviewOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-emerald-100 hover:text-emerald-900"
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
              <div className="border-b-2 border-emerald-700 pb-4">
                <h2 className="text-lg font-bold text-emerald-800">
                  UPTD PUSKESMAS PASI MALI
                </h2>
                <p className="text-sm font-semibold text-[#0F2942]">
                  Laporan Data Pasien Rawat Inap &amp; Riwayat Keluhan
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                  <span>Periode Filter: {periodeLabel}</span>
                  <span>
                    Rawat Inap: {filteredData.length} · Masih Dirawat:{' '}
                    {masihDirawatCount} · Sudah Keluar: {sudahKeluarCount} ·
                    Riwayat Keluhan: {filteredKeluhanData.length}
                  </span>
                </div>
              </div>

              {/* Bagian 1: Rekapitulasi Data Pasien Rawat Inap */}
              <div>
                <h3 className="mb-3 text-sm font-bold text-[#0F2942]">
                  1. Rekapitulasi Data Pasien Rawat Inap
                </h3>
                {filteredData.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-600">
                    Tidak ada data pasien rawat inap pada filter yang dipilih.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-emerald-700 text-white">
                          <th className="border border-emerald-600 px-3 py-2">No.</th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Nama Pasien
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Jenis Kelamin
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Umur
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Kamar &amp; Bed
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Pemeriksaan Fisik
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Tanggal Masuk
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Tanggal Keluar
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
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
                              className={
                                idx % 2 === 1 ? 'bg-[#F4FBF7]' : 'bg-white'
                              }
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
                              <td className="border border-slate-300 px-3 py-2 tabular-nums whitespace-nowrap">
                                {formatUmur(pasien.umur)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 whitespace-nowrap">
                                {resolveKamar(item)} · Bed {item.nomorBed}
                              </td>
                              <td className="border border-slate-300 px-3 py-2 tabular-nums">
                                {formatVitalsRingkas(item)}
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
                <h3 className="mb-3 text-sm font-bold text-[#0F2942]">
                  2. Riwayat Keluhan Pasien
                </h3>
                {filteredKeluhanData.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-600">
                    Belum ada riwayat keluhan pasien yang tersimpan pada filter ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="bg-emerald-700 text-white">
                          <th className="border border-emerald-600 px-3 py-2">No.</th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Tanggal Masuk
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Nama Pasien
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            NIK
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Umur
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Riwayat Penyakit
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Keluhan
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Diagnosis
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Catatan Tambahan
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
                            Kamar
                          </th>
                          <th className="border border-emerald-600 px-3 py-2">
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
                              className={
                                idx % 2 === 1 ? 'bg-[#F4FBF7]' : 'bg-white'
                              }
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
                              <td className="border border-slate-300 px-3 py-2 tabular-nums whitespace-nowrap">
                                {formatUmur(pasien.umur)}
                              </td>
                              <td className="border border-slate-300 px-3 py-2">
                                {item.riwayatPenyakit?.trim() || '-'}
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
