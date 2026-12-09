import { CheckCircle2, Clock, Shield, UserCheck, UserX, X } from 'lucide-react';
import { StaffRole, StaffUserRecord } from '../types';

interface StaffAccessModalProps {
  open: boolean;
  currentUid: string;
  users: StaffUserRecord[];
  updatingUid: string | null;
  onChangeRole: (user: StaffUserRecord, nextRole: StaffRole) => void;
  onClose: () => void;
}

export function StaffAccessModal({
  open,
  currentUid,
  users,
  updatingUid,
  onChangeRole,
  onClose,
}: StaffAccessModalProps) {
  if (!open) return null;

  const sortedUsers = [...users].sort((a, b) => {
    const order: Record<StaffRole, number> = {
      pending: 0,
      admin: 1,
      petugas: 2,
    };
    if (order[a.role] !== order[b.role]) {
      return order[a.role] - order[b.role];
    }
    return a.namaLengkap.localeCompare(b.namaLengkap);
  });

  const pendingCount = users.filter((u) => u.role === 'pending').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-access-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B2545] text-sky-200">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="staff-access-modal-title"
                className="text-base font-bold text-[#0B2545]"
              >
                Kelola Akses Petugas
              </h3>
              <p className="text-xs text-slate-500">
                Setujui atau nonaktifkan akun Google petugas Puskesmas Pasi Mali.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors"
            aria-label="Tutup kelola akses"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-4 py-3 text-xs leading-relaxed text-slate-700">
            <span className="font-semibold text-[#0B2545]">Cara menambah petugas atau perangkat lain:</span>{' '}
            Jika menggunakan akun Google yang sama di laptop dan HP, akses langsung aktif. Jika petugas lain masuk dengan akun Google berbeda, akunnya akan muncul di bawah ini dengan status{' '}
            <span className="font-semibold text-amber-700">Menunggu Persetujuan</span> sampai Anda menekan tombol{' '}
            <span className="font-semibold text-emerald-700">Setujui</span>.
          </div>

          {pendingCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                Ada {pendingCount} akun petugas yang sedang menunggu persetujuan akses.
              </span>
            </div>
          )}

          {sortedUsers.length === 0 ? (
            <div className="rounded-xl border border-slate-200 px-5 py-8 text-center text-xs text-slate-500">
              Belum ada daftar akun petugas yang tercatat.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
              {sortedUsers.map((user) => {
                const isSelf = user.uid === currentUid;
                const isUpdating = updatingUid === user.uid;

                return (
                  <div
                    key={user.uid}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#0B2545] truncate">
                          {user.namaLengkap}
                        </p>
                        {isSelf && (
                          <span className="text-[11px] font-semibold text-[#0284C7]">
                            (Akun Anda)
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 truncate">
                        {user.email}
                      </p>
                      <p className="mt-1 text-xs font-medium">
                        {user.role === 'admin' && (
                          <span className="inline-flex items-center gap-1 text-[#0284C7]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Admin Utama
                          </span>
                        )}
                        {user.role === 'petugas' && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Petugas Aktif
                          </span>
                        )}
                        {user.role === 'pending' && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Clock className="h-3.5 w-3.5" />
                            Menunggu Persetujuan
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!isSelf && user.role === 'pending' && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => onChangeRole(user, 'petugas')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>Setujui Petugas</span>
                        </button>
                      )}

                      {!isSelf && user.role === 'petugas' && (
                        <>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => onChangeRole(user, 'admin')}
                            className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-[#0B2545] hover:bg-sky-100 disabled:opacity-60 transition-colors"
                          >
                            Jadikan Admin
                          </button>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => onChangeRole(user, 'pending')}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 transition-colors"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            <span>Nonaktifkan</span>
                          </button>
                        </>
                      )}

                      {!isSelf && user.role === 'admin' && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => onChangeRole(user, 'petugas')}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
                        >
                          Ubah ke Petugas
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#0B2545] px-5 py-2 text-xs font-semibold text-white hover:bg-[#133A6B] transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
