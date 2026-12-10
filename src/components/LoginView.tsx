import React, { useState } from 'react';
import {
  BedDouble,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileText,
  LogIn,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { OFFICIAL_LOGO_URL, PETUGAS_ACCOUNTS } from '../data/seedData';
import { PetugasSession } from '../types';

interface LoginViewProps {
  onLoginSuccess: (session: PetugasSession) => void;
}

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setErrorMsg('Nama pengguna dan kata sandi wajib diisi.');
      return;
    }

    const matched = PETUGAS_ACCOUNTS.find(
      (acc) =>
        acc.username.toLowerCase() === cleanUser && acc.password === cleanPass
    );

    if (!matched) {
      setErrorMsg('Nama pengguna atau kata sandi tidak sesuai.');
      return;
    }

    setErrorMsg('');
    onLoginSuccess({
      username: matched.username,
      namaLengkap: matched.namaLengkap,
      jabatan: matched.jabatan,
    });
  };

  const handleFillDemo = () => {
    setUsername('petugas');
    setPassword('123456');
    setErrorMsg('');
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-white p-4 sm:p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-emerald-200/80 bg-white shadow-[0_18px_48px_-16px_rgba(16,185,129,0.18)] md:grid-cols-12">
        {/* Panel Kiri: Informasi Sistem & Pelayanan */}
        <div className="relative flex flex-col justify-between overflow-hidden border-b border-emerald-200/70 bg-gradient-to-br from-[#ECFDF5] via-[#F2FBF7] to-[#EFF8FF] p-7 text-slate-900 sm:p-9 md:col-span-5 md:border-b-0 md:border-r">
          <div
            className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-emerald-200/35"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 -left-14 h-48 w-48 rounded-full bg-sky-200/30"
            aria-hidden="true"
          />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Portal Resmi Petugas</span>
            </div>

            <h1 className="mt-3 text-2xl font-bold leading-tight text-[#0F2942] text-balance">
              Sistem Informasi Pengelolaan Data Pasien Rawat Inap
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Membantu petugas UPTD Puskesmas Pasi Mali mengelola identitas pasien, ketersediaan tempat tidur, rawat inap, riwayat keluhan, dan laporan secara terpadu.
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-emerald-200/80 pt-6 text-xs text-slate-700">
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-xs">
                <Users className="h-3.5 w-3.5" />
              </div>
              <span>Pengelolaan data pasien dan umur terstruktur</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#0284C7] shadow-xs">
                <BedDouble className="h-3.5 w-3.5" />
              </div>
              <span>Pantau bed tersedia Kamar Pria &amp; Wanita</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-xs">
                <ClipboardCheck className="h-3.5 w-3.5" />
              </div>
              <span>Pencatatan pasien masuk, vital &amp; keluar</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#0284C7] shadow-xs">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <span>Rekapitulasi, ekspor Excel &amp; cetak PDF</span>
            </div>
          </div>
        </div>

        {/* Panel Kanan: Logo Resmi & Form Login */}
        <div className="flex flex-col justify-center bg-white p-7 sm:p-10 md:col-span-7">
          <div className="mb-6 flex flex-col items-center border-b border-emerald-100 pb-5 text-center sm:flex-row sm:items-center sm:gap-4 sm:text-left">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-emerald-200/80 bg-white p-1.5 shadow-xs">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Logo Resmi UPTD Puskesmas Pasi Mali"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="mt-3 sm:mt-0">
              <p className="text-sm font-bold tracking-wide text-emerald-800 sm:text-base">
                UPTD PUSKESMAS PASI MALI
              </p>
              <p className="text-xs font-semibold text-slate-600">
                KEC. WOYLA BARAT, KAB. ACEH BARAT
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#0284C7]">
                Data Pasien Rawat Inap
              </p>
              <h2 className="mt-2 text-lg font-bold text-[#0F2942] sm:text-xl">
                Masuk Petugas
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                Masukkan nama pengguna dan kata sandi untuk melanjutkan ke dashboard.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="loginUsername"
                className="block text-xs font-semibold text-slate-700"
              >
                Nama Pengguna
              </label>
              <input
                id="loginUsername"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan nama pengguna"
                className="mt-1.5 w-full rounded-xl border border-emerald-200/90 bg-[#F9FDFB] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="loginPassword"
                className="block text-xs font-semibold text-slate-700"
              >
                Kata Sandi
              </label>
              <div className="relative mt-1.5">
                <input
                  id="loginPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-emerald-200/90 bg-[#F9FDFB] py-2.5 pl-4 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Masuk ke Sistem</span>
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-[#F2FBF6] px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-semibold text-[#0F2942]">
                  Akun Petugas Contoh
                </p>
                <p className="mt-0.5 font-mono text-xs text-slate-600">
                  petugas · 123456
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleFillDemo}
              className="rounded-xl border border-emerald-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors whitespace-nowrap"
            >
              Isi Otomatis
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
