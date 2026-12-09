import React from 'react';
import {
  BedDouble,
  ChevronRight,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Shield,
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
  onOpenStaffAccess?: () => void;
  pendingStaffCount?: number;
}

const MENU_ITEMS: { id: MenuId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pasien', label: 'Data Pasien', icon: Users },
  { id: 'kamar', label: 'Data Kamar', icon: BedDouble },
  { id: 'rawat-inap', label: 'Data Rawat Inap', icon: ClipboardList },
  { id: 'laporan', label: 'Laporan', icon: FileText },
];

export function Sidebar({
  activeMenu,
  onSelectMenu,
  mobileOpen,
  onCloseMobile,
  petugas,
  onLogout,
  onOpenStaffAccess,
  pendingStaffCount = 0,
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
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[1px] lg:hidden no-print"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-gradient-to-b from-[#0B2545] via-[#103460] to-[#133D73] text-white shadow-lg transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigasi Utama"
      >
        {/* Logo Resmi & Identitas UPTD Puskesmas Pasi Mali */}
        <div className="flex items-center justify-between border-b border-white/12 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Logo Resmi UPTD Puskesmas Pasi Mali"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold leading-snug tracking-wide text-white">
                UPTD PUSKESMAS PASI MALI
              </p>
              <p className="mt-0.5 text-[11px] text-sky-200/80 truncate">
                Pasien &amp; Rawat Inap
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-sky-200 hover:bg-white/10 hover:text-white lg:hidden"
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
                className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${
                  isActive
                    ? 'bg-white text-[#0B2545] font-semibold shadow-sm'
                    : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#0284C7]'
                        : 'text-sky-200/75 group-hover:text-white'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {isActive && (
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Profil Petugas & Logout */}
        <div className="border-t border-white/12 p-4 space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/8 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-400/20 text-sm font-bold text-emerald-200">
              {initialLetter}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {petugas.namaLengkap}
              </p>
              <p className="mt-0.5 text-xs text-sky-200/75 truncate">
                {petugas.jabatan}
              </p>
            </div>
          </div>

          {petugas.role === 'admin' && onOpenStaffAccess && (
            <button
              type="button"
              onClick={() => {
                onOpenStaffAccess();
                onCloseMobile();
              }}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-sky-100 hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                <span className="truncate">Kelola Akses Petugas</span>
              </span>
              {pendingStaffCount > 0 && (
                <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums">
                  {pendingStaffCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-300/25 bg-sky-400/15 px-3 py-2.5 text-xs font-semibold text-white hover:bg-sky-400/25 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-4 w-4 shrink-0 text-sky-200" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
