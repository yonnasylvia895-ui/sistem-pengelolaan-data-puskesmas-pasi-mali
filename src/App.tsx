/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { KamarView } from './components/KamarView';
import { LaporanView } from './components/LaporanView';
import { LoginView } from './components/LoginView';
import { PasienView } from './components/PasienView';
import { RawatInapView } from './components/RawatInapView';
import { Sidebar } from './components/Sidebar';
import { Toast, ToastMessage } from './components/Toast';
import {
  INITIAL_KAMAR,
  INITIAL_PASIEN,
  INITIAL_RAWAT_INAP,
  OFFICIAL_LOGO_URL,
  PETUGAS_ACCOUNTS,
  STORAGE_KEYS,
  loadFromStorage,
  saveToStorage,
} from './data/seedData';
import { Kamar, MenuId, Pasien, PetugasSession, RawatInap } from './types';
import { formatTanggalLengkapId, getTodayIso } from './utils/format';

const MENU_TITLES: Record<MenuId, string> = {
  dashboard: 'Dashboard',
  pasien: 'Data Pasien',
  kamar: 'Data Kamar',
  'rawat-inap': 'Data Rawat Inap',
  laporan: 'Laporan',
};

function loadSession(): PetugasSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PetugasSession>;
    if (
      !parsed ||
      typeof parsed.username !== 'string' ||
      typeof parsed.namaLengkap !== 'string'
    ) {
      return null;
    }
    const validAccount = PETUGAS_ACCOUNTS.find(
      (acc) => acc.username === parsed.username
    );
    if (!validAccount) return null;
    return {
      username: validAccount.username,
      namaLengkap: validAccount.namaLengkap,
      jabatan: validAccount.jabatan,
    };
  } catch {
    return null;
  }
}

function loadKamarSafely(): Kamar[] {
  const loaded = loadFromStorage<Kamar[]>(STORAGE_KEYS.KAMAR, INITIAL_KAMAR);
  const pria = loaded.find((k) => k.id === 'kmr-pria');
  const wanita = loaded.find((k) => k.id === 'kmr-wanita');
  return [
    pria && typeof pria.jumlahBed === 'number' && pria.jumlahBed >= 1
      ? {
          id: 'kmr-pria',
          namaKamar: 'Kamar Pria',
          untukJenisKelamin: 'Laki-laki',
          jumlahBed: pria.jumlahBed,
        }
      : INITIAL_KAMAR[0],
    wanita && typeof wanita.jumlahBed === 'number' && wanita.jumlahBed >= 1
      ? {
          id: 'kmr-wanita',
          namaKamar: 'Kamar Wanita',
          untukJenisKelamin: 'Perempuan',
          jumlahBed: wanita.jumlahBed,
        }
      : INITIAL_KAMAR[1],
  ];
}

function loadPasienSafely(): Pasien[] {
  const loaded = loadFromStorage<Pasien[]>(STORAGE_KEYS.PASIEN, INITIAL_PASIEN);
  if (!Array.isArray(loaded)) return INITIAL_PASIEN;
  return loaded.map((p) => {
    if (p.nik && p.nik.trim() !== '') return p;
    const seedMatch = INITIAL_PASIEN.find((s) => s.id === p.id);
    return seedMatch?.nik ? { ...p, nik: seedMatch.nik } : p;
  });
}

export default function App() {
  const [session, setSession] = useState<PetugasSession | null>(() =>
    loadSession()
  );
  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [pasienList, setPasienList] = useState<Pasien[]>(() =>
    loadPasienSafely()
  );
  const [kamarList, setKamarList] = useState<Kamar[]>(() => loadKamarSafely());
  const [rawatInapList, setRawatInapList] = useState<RawatInap[]>(() =>
    loadFromStorage<RawatInap[]>(STORAGE_KEYS.RAWAT_INAP, INITIAL_RAWAT_INAP)
  );

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.PASIEN, pasienList);
  }, [pasienList]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.KAMAR, kamarList);
  }, [kamarList]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.RAWAT_INAP, rawatInapList);
  }, [rawatInapList]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (
    type: ToastMessage['type'],
    title: string,
    description: string
  ) => {
    setToast({
      id: Date.now(),
      type,
      title,
      description,
    });
  };

  const handleLoginSuccess = (petugas: PetugasSession) => {
    setSession(petugas);
    setActiveMenu('dashboard');
    saveToStorage(STORAGE_KEYS.SESSION, petugas);
  };

  const handleRequestLogout = () => {
    setLogoutConfirmOpen(true);
  };

  const handleCancelLogout = () => {
    setLogoutConfirmOpen(false);
    setMobileMenuOpen(false);
  };

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    setSession(null);
    setMobileMenuOpen(false);
    try {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
    } catch {
      // Ignore storage error
    }
  };

  // Handlers Pasien
  const handleAddPasien = (pasien: Pasien) => {
    setPasienList((prev) => {
      const next = [pasien, ...prev];
      saveToStorage(STORAGE_KEYS.PASIEN, next);
      return next;
    });
    showToast(
      'success',
      'Data Pasien Tersimpan',
      `Data pasien "${pasien.nama}" berhasil ditambahkan.`
    );
  };

  const handleUpdatePasien = (updated: Pasien) => {
    setPasienList((prev) => {
      const next = prev.map((p) => (p.id === updated.id ? updated : p));
      saveToStorage(STORAGE_KEYS.PASIEN, next);
      return next;
    });
    setRawatInapList((prev) => {
      const next = prev.map((ri) =>
        ri.pasienId === updated.id
          ? {
              ...ri,
              pasienNamaFallback: updated.nama,
              pasienNikFallback: updated.nik || '',
              pasienJenisKelaminFallback: updated.jenisKelamin,
            }
          : ri
      );
      saveToStorage(STORAGE_KEYS.RAWAT_INAP, next);
      return next;
    });
    showToast(
      'success',
      'Data Pasien Diperbarui',
      `Perubahan data pasien "${updated.nama}" berhasil disimpan.`
    );
  };

  const handleDeletePasien = (id: string) => {
    const target = pasienList.find((p) => p.id === id);
    setPasienList((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveToStorage(STORAGE_KEYS.PASIEN, next);
      return next;
    });
    showToast(
      'delete',
      'Data Pasien Dihapus',
      target
        ? `Data pasien "${target.nama}" telah dihapus.`
        : 'Data pasien berhasil dihapus.'
    );
  };

  // Handler Kamar (hanya Kamar Pria dan Kamar Wanita, pengaturan jumlah bed)
  const handleUpdateKamar = (updated: Kamar) => {
    setKamarList((prev) => {
      const next = prev.map((k) => (k.id === updated.id ? updated : k));
      saveToStorage(STORAGE_KEYS.KAMAR, next);
      return next;
    });
    showToast(
      'success',
      'Kapasitas Kamar Diperbarui',
      `${updated.namaKamar} kini memiliki ${updated.jumlahBed} tempat tidur.`
    );
  };

  // Handlers Rawat Inap
  const handleAddRawatInap = (record: RawatInap) => {
    setRawatInapList((prev) => {
      const next = [record, ...prev];
      saveToStorage(STORAGE_KEYS.RAWAT_INAP, next);
      return next;
    });
    showToast(
      'success',
      'Rawat Inap Dicatat',
      `${record.pasienNamaFallback || 'Pasien'} ditempatkan di ${
        record.kamarNamaFallback || 'Kamar'
      } (Bed ${record.nomorBed}).`
    );
  };

  const handleUpdateRawatInap = (updated: RawatInap) => {
    setRawatInapList((prev) => {
      const next = prev.map((ri) => (ri.id === updated.id ? updated : ri));
      saveToStorage(STORAGE_KEYS.RAWAT_INAP, next);
      return next;
    });
    showToast(
      'success',
      'Data Rawat Inap Diperbarui',
      `Data rawat inap "${updated.pasienNamaFallback || 'Pasien'}" berhasil diperbarui.`
    );
  };

  const handleDeleteRawatInap = (id: string) => {
    const target = rawatInapList.find((ri) => ri.id === id);
    setRawatInapList((prev) => {
      const next = prev.filter((ri) => ri.id !== id);
      saveToStorage(STORAGE_KEYS.RAWAT_INAP, next);
      return next;
    });
    showToast(
      'delete',
      'Catatan Rawat Inap Dihapus',
      target?.pasienNamaFallback
        ? `Catatan rawat inap "${target.pasienNamaFallback}" telah dihapus.`
        : 'Catatan rawat inap berhasil dihapus.'
    );
  };

  if (!session) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex min-h-screen bg-[#EEF5FA] text-slate-900">
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={setActiveMenu}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        petugas={session}
        onLogout={handleRequestLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 lg:hidden">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Logo Resmi UPTD Puskesmas Pasi Mali"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-[#0B2545] truncate">
                  UPTD PUSKESMAS PASI MALI
                </span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-[#0284C7] whitespace-nowrap">
                  {MENU_TITLES[activeMenu]}
                </span>
              </div>
              <h1 className="text-sm font-bold text-[#0B2545] truncate sm:text-base">
                Sistem Informasi Pengelolaan Data Pasien dan Rawat Inap
              </h1>
            </div>
          </div>

          <div className="hidden items-center gap-2 text-xs text-slate-500 md:flex shrink-0 tabular-nums">
            <span>{formatTanggalLengkapId(getTodayIso())}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">
              {session.namaLengkap}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            {activeMenu === 'dashboard' && (
              <DashboardView
                pasienList={pasienList}
                kamarList={kamarList}
                rawatInapList={rawatInapList}
                petugasNama={session.namaLengkap}
                onNavigate={setActiveMenu}
              />
            )}

            {activeMenu === 'pasien' && (
              <PasienView
                pasienList={pasienList}
                rawatInapList={rawatInapList}
                onAddPasien={handleAddPasien}
                onUpdatePasien={handleUpdatePasien}
                onDeletePasien={handleDeletePasien}
              />
            )}

            {activeMenu === 'kamar' && (
              <KamarView
                kamarList={kamarList}
                pasienList={pasienList}
                rawatInapList={rawatInapList}
                onUpdateKamar={handleUpdateKamar}
              />
            )}

            {activeMenu === 'rawat-inap' && (
              <RawatInapView
                rawatInapList={rawatInapList}
                pasienList={pasienList}
                kamarList={kamarList}
                onAddRawatInap={handleAddRawatInap}
                onUpdateRawatInap={handleUpdateRawatInap}
                onDeleteRawatInap={handleDeleteRawatInap}
              />
            )}

            {activeMenu === 'laporan' && (
              <LaporanView
                rawatInapList={rawatInapList}
                pasienList={pasienList}
                kamarList={kamarList}
              />
            )}
          </div>
        </main>
      </div>

      <ConfirmModal
        open={logoutConfirmOpen}
        title="Konfirmasi Logout"
        message="Apakah Anda yakin ingin keluar?"
        confirmLabel="Ya"
        cancelLabel="Batal"
        variant="primary"
        onConfirm={handleConfirmLogout}
        onCancel={handleCancelLogout}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
