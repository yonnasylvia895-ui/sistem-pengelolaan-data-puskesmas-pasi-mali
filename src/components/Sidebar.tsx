import React from 'react';
import {
  BedDouble,
  ClipboardList,
  FileText,
  Hospital,
  LayoutDashboard,
  LogOut,
  Users,
  X,
} from 'lucide-react';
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
  { id: 'rawat-inap', label: 'Rawat Inap', icon: ClipboardList },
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
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[1px] lg:hidden no-print"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-gradient-to-b from-[#0B2545] to-[#10325E] text-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Navigasi Utama"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-200 ring-1 ring-sky-300/25">
              <Hospital className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-snug text-white">
                Puskesmas Pasi Mali
              </p>
              <p className="text-xs text-sky-200/80 truncate">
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

        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${
                  isActive
                    ? 'bg-sky-400/20 text-white ring-1 ring-sky-300/30 shadow-sm'
                    : 'text-sky-100/80 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-sky-300' : 'text-sky-200/70'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-white/6 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-400/20 text-sm font-bold text-sky-200">
              {initialLetter}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {petugas.namaLengkap}
              </p>
              <p className="mt-0.5 text-xs text-sky-200/70 truncate">
                {petugas.jabatan}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-sky-100 hover:bg-white/12 hover:text-white transition-colors whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
