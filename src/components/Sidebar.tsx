import React from 'react';
import {
  BedDouble,
  ChevronRight,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Pill,
  Users,
  X,
} from 'lucide-react';
import { OFFICIAL_LOGO_URL } from '../data/seedData';
import { MenuId, PetugasSession } from '../types';

interface SidebarProps {
  activeMenu: MenuId;
  onSelectMenu: (menu: MenuId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  petugas: PetugasSession;
  onLogout: () => void;
}

const MENU_ITEMS: { id: MenuId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pasien', label: 'Data Pasien', icon: Users },
  { id: 'kamar', label: 'Data Kamar', icon: BedDouble },
  { id: 'rawat-inap', label: 'Data Rawat Inap', icon: ClipboardList },
  { id: 'obat-pasien', label: 'Obat Pasien', icon: Pill },
  { id: 'laporan', label: 'Laporan', icon: FileText },
];

export function Sidebar({
  activeMenu,
  onSelectMenu,
  mobileOpen,
  onCloseMobile,
  petugas,
  onLogout,
}: SidebarProps) {
  const handleNavigate = (id: MenuId) => {
    onSelectMenu(id);
    onCloseMobile();
  };

  const initialLetter = petugas.namaLengkap.trim().charAt(0).toUpperCase() || 'P';

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden no-print"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-emerald-200/80 bg-gradient-to-b from-white via-[#F6FCF8] to-[#ECFDF5] text-slate-800 shadow-xs transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigasi Utama"
      >
        {/* Logo Resmi & Identitas UPTD Puskesmas Pasi Mali */}
        <div className="flex items-start justify-between gap-2 border-b border-emerald-200/75 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200/80 bg-white p-1.5 shadow-xs">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Logo Resmi UPTD Puskesmas Pasi Mali"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-snug">
              <p className="text-xs font-bold tracking-wide text-emerald-900">
                UPTD PUSKESMAS PASI MALI
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-600">
                KEC. WOYLA BARAT, KAB. ACEH BARAT
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#0284C7]">
                Data Pasien Rawat Inap
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-100/70 hover:text-emerald-800 lg:hidden shrink-0"
            aria-label="Tutup menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Menu Navigasi */}
        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
                  isActive
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'text-slate-700 hover:bg-emerald-100/70 hover:text-emerald-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-emerald-600 group-hover:text-emerald-800'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {isActive && (
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-emerald-100"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Profil Petugas & Logout */}
        <div className="border-t border-emerald-200/75 p-4 space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200/75 bg-white px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-sm font-bold text-emerald-800">
              {initialLetter}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F2942] truncate">
                {petugas.namaLengkap}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 truncate">
                {petugas.jabatan}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
