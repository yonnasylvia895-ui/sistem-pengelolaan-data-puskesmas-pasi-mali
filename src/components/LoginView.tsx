import React, { useState } from 'react';
import {
  BedDouble,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileText,
  Hospital,
  LogIn,
  Users,
} from 'lucide-react';
import { PETUGAS_ACCOUNTS } from '../data/seedData';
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
    <div className="relative flex min-h-screen items-center justify-center bg-[#EEF5FA] p-4 sm:p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_12px_36px_-12px_rgba(11,37,69,0.14)] md:grid-cols-12">
        {/* Panel Kiri: Identitas Puskesmas Pasi Mali */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B2545] via-[#10325E] to-[#164785] p-7 text-white sm:p-9 md:col-span-5">
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-sky-400/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-sky-300/10"
            aria-hidden="true"
          />

          <div className="relative z-10">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-400/15 text-sky-200 ring-1 ring-sky-300/25">
              <Hospital className="h-6 w-6" />
            </div>

            <h1 className="mt-5 text-2xl font-bold leading-tight text-white text-balance">
              Puskesmas Pasi Mali
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-sky-100/85">
              Sistem Pengelolaan Data Pasien dan Rawat Inap untuk membantu pencatatan pelayanan harian petugas.
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/15 pt-6 text-xs text-sky-100/90">
            <div className="flex items-center gap-3">
              <Users className="h-4 w-4 shrink-0 text-sky-300" />
              <span>Pengelolaan data pasien terstruktur</span>
            </div>
            <div className="flex items-center gap-3">
              <BedDouble className="h-4 w-4 shrink-0 text-sky-300" />
              <span>Pantau ketersediaan bed Kamar Pria &amp; Wanita</span>
            </div>
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-4 w-4 shrink-0 text-sky-300" />
              <span>Pencatatan pasien masuk &amp; keluar rawat inap</span>
            </div>
            <div className="flex items-center gap-3">
              <FileText className="h-4 w-4 shrink-0 text-sky-300" />
              <span>Rekapitulasi dan cetak laporan PDF</span>
            </div>
          </div>
        </div>

        {/* Panel Kanan: Form Masuk Petugas */}
        <div className="flex flex-col justify-center p-7 sm:p-9 md:col-span-7">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#0B2545]">
              Masuk Petugas
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Masukkan nama pengguna dan kata sandi untuk melanjutkan ke dashboard.
            </p>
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
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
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
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pl-4 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0284C7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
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
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B2545] px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#133A6B] transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Masuk ke Sistem</span>
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3">
            <div className="text-xs text-slate-700">
              <p className="font-semibold text-[#0B2545]">Akun Petugas Contoh</p>
              <p className="mt-0.5 font-mono text-xs text-slate-600">
                petugas · 123456
              </p>
            </div>
            <button
              type="button"
              onClick={handleFillDemo}
              className="rounded-lg border border-sky-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B2545] hover:bg-sky-100/70 transition-colors whitespace-nowrap"
            >
              Isi Otomatis
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
