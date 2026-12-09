import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  BedDouble,
  ClipboardCheck,
  Clock,
  FileText,
  LogIn,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { OFFICIAL_LOGO_URL } from '../data/seedData';
import { auth, googleProvider } from '../firebase';
import { PetugasSession } from '../types';

interface LoginViewProps {
  pendingUser?: PetugasSession | null;
  authLoading?: boolean;
  externalError?: string;
  onLogoutPending?: () => void;
}

function mapAuthErrorToIndonesian(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Proses masuk dengan Google dibatalkan. Silakan klik tombol Masuk dengan Google untuk mencoba lagi.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Jendela pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba kembali.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah. Periksa jaringan laptop atau HP Anda lalu coba lagi.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Domain website belum terdaftar di Firebase Auth. Hubungi pengelola sistem.';
  }
  return 'Gagal masuk menggunakan akun Google. Silakan coba beberapa saat lagi.';
}

export function LoginView({
  pendingUser = null,
  authLoading = false,
  externalError = '',
  onLogoutPending,
}: LoginViewProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!result.user.emailVerified) {
        setErrorMsg(
          'Email akun Google ini belum terverifikasi. Gunakan akun Google terverifikasi untuk masuk.'
        );
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorToIndonesian(err));
    } finally {
      setSigningIn(false);
    }
  };

  const combinedError = errorMsg || externalError;

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-[#EAF2F8] via-[#F4F8FB] to-[#E8F5F1] p-4 sm:p-6">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_18px_48px_-14px_rgba(11,37,69,0.16)] md:grid-cols-12">
        {/* Panel Kiri: Informasi Sistem & Pelayanan */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B2545] via-[#103460] to-[#154A8A] p-7 text-white sm:p-9 md:col-span-5">
          <div
            className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-sky-400/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 -left-14 h-48 w-48 rounded-full bg-emerald-400/10"
            aria-hidden="true"
          />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Portal Resmi Petugas</span>
            </div>

            <h1 className="mt-3 text-2xl font-bold leading-tight text-white text-balance">
              Sistem Informasi Pengelolaan Data Pasien dan Rawat Inap
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-sky-100/85">
              Membantu petugas UPTD Puskesmas Pasi Mali mengelola identitas pasien, ketersediaan tempat tidur, rawat inap, riwayat keluhan, dan laporan secara terpadu lintas perangkat.
            </p>
          </div>

          <div className="relative z-10 mt-8 space-y-3 border-t border-white/15 pt-6 text-xs text-sky-100/90">
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-200">
                <Users className="h-3.5 w-3.5" />
              </div>
              <span>Data pasien &amp; keluhan tersinkron di laptop dan HP</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-300">
                <BedDouble className="h-3.5 w-3.5" />
              </div>
              <span>Pantau bed tersedia Kamar Pria &amp; Wanita</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-200">
                <ClipboardCheck className="h-3.5 w-3.5" />
              </div>
              <span>Pencatatan pasien masuk, keluhan &amp; keluar</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-300">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <span>Rekapitulasi riwayat keluhan &amp; cetak PDF</span>
            </div>
          </div>
        </div>

        {/* Panel Kanan: Logo Resmi & Autentikasi Google Petugas */}
        <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-7">
          <div className="mb-6 flex flex-col items-center border-b border-slate-200/80 pb-5 text-center sm:flex-row sm:items-center sm:gap-4 sm:text-left">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Logo Resmi UPTD Puskesmas Pasi Mali"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="mt-3 sm:mt-0">
              <p className="text-sm font-bold tracking-wide text-[#0B2545] sm:text-base">
                UPTD PUSKESMAS PASI MALI
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-[#0284C7] sm:text-xl">
                {pendingUser ? 'Menunggu Persetujuan Akses' : 'Masuk Petugas'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                {pendingUser
                  ? 'Akun Google Anda sedang menunggu persetujuan Admin Puskesmas.'
                  : 'Masuk menggunakan akun Google petugas yang terdaftar untuk mengakses data.'}
              </p>
            </div>
          </div>

          {authLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-sky-200 border-t-[#0B2545]" />
              <p className="mt-3 text-xs font-medium text-slate-600">
                Memeriksa sesi login petugas...
              </p>
            </div>
          ) : pendingUser ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B2545]">
                      Akses Belum Diaktifkan
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">
                      Anda masuk sebagai{' '}
                      <span className="font-semibold text-[#0B2545]">
                        {pendingUser.namaLengkap}
                      </span>{' '}
                      (<span className="font-mono">{pendingUser.email}</span>). Demi keamanan data pasien, Admin Puskesmas perlu menyetujui akun ini terlebih dahulu melalui menu{' '}
                      <span className="font-semibold">Kelola Akses Petugas</span>.
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-500">
                Halaman ini akan terbuka otomatis begitu akses akun Anda disetujui oleh Admin Puskesmas.
              </p>

              {onLogoutPending && (
                <button
                  type="button"
                  onClick={onLogoutPending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <LogOut className="h-4 w-4 text-slate-500" />
                  <span>Keluar / Gunakan Akun Google Lain</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {combinedError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                  {combinedError}
                </div>
              )}

              <button
                type="button"
                disabled={signingIn}
                onClick={handleGoogleSignIn}
                className="inline-flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#13427A] px-5 py-3.5 text-sm font-semibold text-white shadow-sm hover:from-[#103460] hover:to-[#185296] disabled:cursor-not-allowed disabled:opacity-70 transition-all"
              >
                {signingIn ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    <span>Menghubungkan Akun Google...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>Masuk dengan Google</span>
                  </>
                )}
              </button>

              <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3.5 text-xs leading-relaxed text-slate-700">
                <p className="font-semibold text-[#0B2545]">
                  Sinkronisasi Otomatis Laptop &amp; HP
                </p>
                <p className="mt-1 text-slate-600">
                  Gunakan akun Google yang sama di laptop dan HP agar seluruh data pasien, kamar, rawat inap, serta riwayat keluhan langsung muncul di semua perangkat.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
