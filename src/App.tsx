/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { CloudUpload, Menu, RefreshCw, X } from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { DashboardView } from './components/DashboardView';
import { KamarView } from './components/KamarView';
import { LaporanView } from './components/LaporanView';
import { LoginView } from './components/LoginView';
import { PasienView } from './components/PasienView';
import { RawatInapView } from './components/RawatInapView';
import { Sidebar } from './components/Sidebar';
import { StaffAccessModal } from './components/StaffAccessModal';
import { Toast, ToastMessage } from './components/Toast';
import {
  INITIAL_KAMAR,
  OFFICIAL_LOGO_URL,
} from './data/seedData';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from './firebase';
import {
  Kamar,
  MenuId,
  Pasien,
  PetugasSession,
  RawatInap,
  StaffRole,
  StaffUserRecord,
} from './types';
import { formatTanggalLengkapId, getTodayIso } from './utils/format';
import {
  commitSeedOrMigration,
  detectLocalMigrationPlan,
  getInitialLocalSeedPayload,
} from './utils/migration';

const MENU_TITLES: Record<MenuId, string> = {
  dashboard: 'Dashboard',
  pasien: 'Data Pasien',
  kamar: 'Data Kamar',
  'rawat-inap': 'Data Rawat Inap',
  laporan: 'Laporan',
};

function getTimestampMillis(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [petugas, setPetugas] = useState<PetugasSession | null>(null);
  const [authError, setAuthError] = useState('');
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [staffAccessOpen, setStaffAccessOpen] = useState(false);
  const [updatingStaffUid, setUpdatingStaffUid] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [pasienList, setPasienList] = useState<Pasien[]>([]);
  const [kamarList, setKamarList] = useState<Kamar[]>(INITIAL_KAMAR);
  const [rawatInapList, setRawatInapList] = useState<RawatInap[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUserRecord[]>([]);

  const [cloudLoaded, setCloudLoaded] = useState({
    pasien: false,
    kamar: false,
    rawatInap: false,
  });
  const [migratingLocal, setMigratingLocal] = useState(false);
  const [migrationBannerDismissed, setMigrationBannerDismissed] =
    useState(false);
  const seedCheckedUidRef = useRef<string | null>(null);

  if (fatalError) {
    throw fatalError;
  }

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

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // 1. Firebase Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setPetugas(null);
        setPasienList([]);
        setKamarList(INITIAL_KAMAR);
        setRawatInapList([]);
        setStaffUsers([]);
        setCloudLoaded({ pasien: false, kamar: false, rawatInap: false });
        seedCheckedUidRef.current = null;
      }
    });
    return unsubscribe;
  }, []);

  // 2. Load & subscribe to current user profile (/users/{uid})
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    if (!firebaseUser.email || !firebaseUser.emailVerified) {
      setAuthError(
        'Email akun Google belum terverifikasi. Gunakan akun Google terverifikasi untuk masuk.'
      );
      void signOut(auth);
      return;
    }

    setAuthError('');
    let cancelled = false;
    let unsubscribeProfile: (() => void) | undefined;

    const userDocRef = doc(db, 'users', firebaseUser.uid);
    const isBootstrapped =
      firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const defaultNama = (
      firebaseUser.displayName?.trim() ||
      firebaseUser.email.split('@')[0] ||
      'Petugas Puskesmas'
    ).slice(0, 120);

    const initAndSubscribeUser = async () => {
      try {
        const snap = await getDoc(userDocRef);
        if (cancelled) return;

        if (!snap.exists()) {
          await setDoc(userDocRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            namaLengkap: defaultNama,
            jabatan: isBootstrapped
              ? 'Admin Puskesmas Pasi Mali'
              : 'Petugas Rawat Inap',
            role: isBootstrapped ? 'admin' : 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          if (isBootstrapped && data?.role !== 'admin') {
            await updateDoc(userDocRef, {
              role: 'admin',
              jabatan: 'Admin Puskesmas Pasi Mali',
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        if (!cancelled) {
          try {
            handleFirestoreError(
              error,
              OperationType.WRITE,
              `users/${firebaseUser.uid}`
            );
          } catch (wrapped) {
            setFatalError(
              wrapped instanceof Error ? wrapped : new Error(String(wrapped))
            );
          }
        }
        return;
      }

      if (cancelled) return;

      unsubscribeProfile = onSnapshot(
        userDocRef,
        (docSnap) => {
          if (!docSnap.exists()) return;
          const d = docSnap.data();
          const rawRole = d.role as StaffRole | undefined;
          const effectiveRole: StaffRole = isBootstrapped
            ? 'admin'
            : rawRole === 'admin' || rawRole === 'petugas' || rawRole === 'pending'
            ? rawRole
            : 'pending';

          setPetugas({
            uid: firebaseUser.uid,
            email: String(d.email || firebaseUser.email || ''),
            namaLengkap: String(d.namaLengkap || defaultNama),
            jabatan: String(
              d.jabatan ||
                (effectiveRole === 'admin'
                  ? 'Admin Puskesmas Pasi Mali'
                  : 'Petugas Rawat Inap')
            ),
            role: effectiveRole,
          });
        },
        (error) => {
          try {
            handleFirestoreError(
              error,
              OperationType.GET,
              `users/${firebaseUser.uid}`
            );
          } catch (wrapped) {
            setFatalError(
              wrapped instanceof Error ? wrapped : new Error(String(wrapped))
            );
          }
        }
      );
    };

    void initAndSubscribeUser();

    return () => {
      cancelled = true;
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, [authReady, firebaseUser]);

  const isApprovedStaff = Boolean(
    authReady &&
      petugas &&
      (petugas.role === 'admin' || petugas.role === 'petugas')
  );

  // 3. One-time initial Firestore seed or automatic localStorage migration when DB is empty
  useEffect(() => {
    if (!isApprovedStaff || !petugas) return;
    if (seedCheckedUidRef.current === petugas.uid) return;
    seedCheckedUidRef.current = petugas.uid;

    let cancelled = false;

    const ensureInitialCloudData = async () => {
      try {
        const [seedSnap, kamarSnap, pasienSnap] = await Promise.all([
          getDoc(doc(db, 'meta', 'seed')),
          getDocs(query(collection(db, 'kamar'), limit(5))),
          getDocs(query(collection(db, 'pasien'), limit(5))),
        ]);
        if (cancelled) return;

        if (!seedSnap.exists() && kamarSnap.empty && pasienSnap.empty) {
          const payload = getInitialLocalSeedPayload();
          await commitSeedOrMigration(
            {
              kamarToSync: payload.kamar,
              pasienToCreate: payload.pasien,
              pasienToUpdate: [],
              rawatInapToCreate: payload.rawatInap,
              rawatInapToUpdate: [],
              totalCount:
                payload.kamar.length +
                payload.pasien.length +
                payload.rawatInap.length,
            },
            petugas.uid,
            true
          );

          if (!cancelled && payload.fromLocalStorage) {
            showToast(
              'success',
              'Data Lama Tersinkron ke Cloud',
              'Data pasien, kamar, dan rawat inap dari perangkat ini berhasil dipindahkan ke database bersama.'
            );
          }
        } else if (kamarSnap.empty) {
          await commitSeedOrMigration(
            {
              kamarToSync: INITIAL_KAMAR,
              pasienToCreate: [],
              pasienToUpdate: [],
              rawatInapToCreate: [],
              rawatInapToUpdate: [],
              totalCount: INITIAL_KAMAR.length,
            },
            petugas.uid,
            false
          );
        }
      } catch (error) {
        if (!cancelled) {
          try {
            handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
          } catch (wrapped) {
            setFatalError(
              wrapped instanceof Error ? wrapped : new Error(String(wrapped))
            );
          }
        }
      }
    };

    void ensureInitialCloudData();

    return () => {
      cancelled = true;
    };
  }, [isApprovedStaff, petugas]);

  // 4. Real-time Firestore subscriptions for approved staff (bounded with limit)
  useEffect(() => {
    if (!isApprovedStaff || !petugas) return;

    const pasienQuery = query(collection(db, 'pasien'), limit(500));
    const kamarQuery = query(collection(db, 'kamar'), limit(10));
    const rawatInapQuery = query(collection(db, 'rawat_inap'), limit(500));

    const unsubPasien = onSnapshot(
      pasienQuery,
      (snapshot) => {
        const docsWithTs = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            pasien: {
              id: String(data.id || d.id),
              nik: data.nik ? String(data.nik) : '',
              nama: String(data.nama || ''),
              jenisKelamin:
                data.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
              tanggalLahir: String(data.tanggalLahir || ''),
              alamat: String(data.alamat || ''),
              nomorTelepon: String(data.nomorTelepon || ''),
            } as Pasien,
            ts: getTimestampMillis(data.createdAt),
          };
        });
        docsWithTs.sort((a, b) => b.ts - a.ts);
        setPasienList(docsWithTs.map((item) => item.pasien));
        setCloudLoaded((prev) => ({ ...prev, pasien: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'pasien');
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );

    const unsubKamar = onSnapshot(
      kamarQuery,
      (snapshot) => {
        const map = new Map<string, Kamar>();
        for (const d of snapshot.docs) {
          const data = d.data();
          const id = String(data.id || d.id);
          if (id === 'kmr-pria' || id === 'kmr-wanita') {
            map.set(id, {
              id,
              namaKamar: id === 'kmr-pria' ? 'Kamar Pria' : 'Kamar Wanita',
              untukJenisKelamin:
                id === 'kmr-pria' ? 'Laki-laki' : 'Perempuan',
              jumlahBed:
                typeof data.jumlahBed === 'number' && data.jumlahBed >= 1
                  ? data.jumlahBed
                  : 4,
            });
          }
        }
        setKamarList([
          map.get('kmr-pria') || INITIAL_KAMAR[0],
          map.get('kmr-wanita') || INITIAL_KAMAR[1],
        ]);
        setCloudLoaded((prev) => ({ ...prev, kamar: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'kamar');
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );

    const unsubRawatInap = onSnapshot(
      rawatInapQuery,
      (snapshot) => {
        const docsWithTs = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            record: {
              id: String(data.id || d.id),
              pasienId: String(data.pasienId || ''),
              kamarId: String(data.kamarId || ''),
              nomorBed: Number(data.nomorBed || 1),
              tanggalMasuk: String(data.tanggalMasuk || ''),
              tanggalKeluar: String(data.tanggalKeluar || ''),
              keluhan: String(data.keluhan || ''),
              diagnosis: String(data.diagnosis || ''),
              catatanTambahan: String(data.catatanTambahan || ''),
              pasienNamaFallback: String(data.pasienNamaFallback || ''),
              pasienNikFallback: String(data.pasienNikFallback || ''),
              pasienJenisKelaminFallback:
                data.pasienJenisKelaminFallback === 'Laki-laki' ||
                data.pasienJenisKelaminFallback === 'Perempuan'
                  ? data.pasienJenisKelaminFallback
                  : undefined,
              kamarNamaFallback: String(data.kamarNamaFallback || ''),
            } as RawatInap,
            ts: getTimestampMillis(data.createdAt),
          };
        });
        docsWithTs.sort(
          (a, b) =>
            b.record.tanggalMasuk.localeCompare(a.record.tanggalMasuk) ||
            b.ts - a.ts
        );
        setRawatInapList(docsWithTs.map((item) => item.record));
        setCloudLoaded((prev) => ({ ...prev, rawatInap: true }));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'rawat_inap');
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );

    return () => {
      unsubPasien();
      unsubKamar();
      unsubRawatInap();
    };
  }, [isApprovedStaff, petugas?.uid]);

  // 5. Real-time list of staff accounts for Admin only
  useEffect(() => {
    if (!isApprovedStaff || petugas?.role !== 'admin') {
      setStaffUsers([]);
      return;
    }

    const usersQuery = query(collection(db, 'users'), limit(100));
    const unsubscribe = onSnapshot(
      usersQuery,
      (snapshot) => {
        const list: StaffUserRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          const role: StaffRole =
            data.role === 'admin' ||
            data.role === 'petugas' ||
            data.role === 'pending'
              ? data.role
              : 'pending';
          return {
            uid: String(data.uid || d.id),
            email: String(data.email || ''),
            namaLengkap: String(data.namaLengkap || ''),
            jabatan: String(data.jabatan || ''),
            role,
          };
        });
        setStaffUsers(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'users');
        } catch (wrapped) {
          setFatalError(
            wrapped instanceof Error ? wrapped : new Error(String(wrapped))
          );
        }
      }
    );

    return unsubscribe;
  }, [isApprovedStaff, petugas?.role]);

  // 6. Detect any unsynced localStorage data left on this browser
  const localSyncPlan = useMemo(() => {
    if (!cloudLoaded.pasien || !cloudLoaded.kamar || !cloudLoaded.rawatInap) {
      return null;
    }
    const plan = detectLocalMigrationPlan(pasienList, kamarList, rawatInapList);
    return plan.totalCount > 0 ? plan : null;
  }, [cloudLoaded, pasienList, kamarList, rawatInapList]);

  const handleSyncLocalToCloud = async () => {
    if (!localSyncPlan || !petugas) return;
    setMigratingLocal(true);
    try {
      await commitSeedOrMigration(localSyncPlan, petugas.uid, false);
      showToast(
        'success',
        'Sinkronisasi Data Lama Berhasil',
        `${localSyncPlan.totalCount} data dari perangkat ini telah disimpan ke cloud dan kini tampil di laptop maupun HP.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.WRITE, 'migration');
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    } finally {
      setMigratingLocal(false);
    }
  };

  // Logout handlers
  const handleRequestLogout = () => {
    setLogoutConfirmOpen(true);
  };

  const handleCancelLogout = () => {
    setLogoutConfirmOpen(false);
    setMobileMenuOpen(false);
  };

  const handleConfirmLogout = async () => {
    setLogoutConfirmOpen(false);
    setMobileMenuOpen(false);
    setStaffAccessOpen(false);
    try {
      await signOut(auth);
    } catch {
      showToast(
        'delete',
        'Gagal Keluar',
        'Terjadi kendala saat mengakhiri sesi. Silakan coba lagi.'
      );
    }
  };

  // Staff RBAC management handler (Admin only)
  const handleChangeStaffRole = async (
    targetUser: StaffUserRecord,
    nextRole: StaffRole
  ) => {
    setUpdatingStaffUid(targetUser.uid);
    const path = `users/${targetUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: nextRole,
        jabatan:
          nextRole === 'admin'
            ? 'Admin Puskesmas Pasi Mali'
            : 'Petugas Rawat Inap',
        updatedAt: serverTimestamp(),
      });
      showToast(
        'success',
        'Hak Akses Diperbarui',
        nextRole === 'pending'
          ? `Akses "${targetUser.namaLengkap}" telah dinonaktifkan.`
          : `Akun "${targetUser.namaLengkap}" kini aktif sebagai ${
              nextRole === 'admin' ? 'Admin' : 'Petugas'
            }.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    } finally {
      setUpdatingStaffUid(null);
    }
  };

  // Handlers Pasien (Firestore)
  const handleAddPasien = async (pasien: Pasien) => {
    if (!petugas) return;
    const path = `pasien/${pasien.id}`;
    try {
      await setDoc(doc(db, 'pasien', pasien.id), {
        id: pasien.id,
        nik: pasien.nik || '',
        nama: pasien.nama,
        jenisKelamin: pasien.jenisKelamin,
        tanggalLahir: pasien.tanggalLahir,
        alamat: pasien.alamat,
        nomorTelepon: pasien.nomorTelepon,
        createdBy: petugas.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        'success',
        'Data Pasien Tersimpan',
        `Data pasien "${pasien.nama}" berhasil ditambahkan dan tersinkron ke semua perangkat.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  const handleUpdatePasien = async (updated: Pasien) => {
    const path = `pasien/${updated.id}`;
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'pasien', updated.id), {
        nik: updated.nik || '',
        nama: updated.nama,
        jenisKelamin: updated.jenisKelamin,
        tanggalLahir: updated.tanggalLahir,
        alamat: updated.alamat,
        nomorTelepon: updated.nomorTelepon,
        updatedAt: serverTimestamp(),
      });

      const linkedAdmissions = rawatInapList.filter(
        (ri) => ri.pasienId === updated.id
      );
      for (const ri of linkedAdmissions) {
        batch.update(doc(db, 'rawat_inap', ri.id), {
          pasienNamaFallback: updated.nama,
          pasienNikFallback: updated.nik || '',
          pasienJenisKelaminFallback: updated.jenisKelamin,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      showToast(
        'success',
        'Data Pasien Diperbarui',
        `Perubahan data pasien "${updated.nama}" berhasil disimpan.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  const handleDeletePasien = async (id: string) => {
    const target = pasienList.find((p) => p.id === id);
    const path = `pasien/${id}`;
    try {
      await deleteDoc(doc(db, 'pasien', id));
      showToast(
        'delete',
        'Data Pasien Dihapus',
        target
          ? `Data pasien "${target.nama}" telah dihapus.`
          : 'Data pasien berhasil dihapus.'
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  // Handler Kamar (Firestore)
  const handleUpdateKamar = async (updated: Kamar) => {
    const path = `kamar/${updated.id}`;
    try {
      await updateDoc(doc(db, 'kamar', updated.id), {
        jumlahBed: updated.jumlahBed,
        updatedAt: serverTimestamp(),
      });
      showToast(
        'success',
        'Kapasitas Kamar Diperbarui',
        `${updated.namaKamar} kini memiliki ${updated.jumlahBed} tempat tidur.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  // Handlers Rawat Inap (Firestore)
  const handleAddRawatInap = async (record: RawatInap) => {
    if (!petugas) return;
    const path = `rawat_inap/${record.id}`;
    try {
      await setDoc(doc(db, 'rawat_inap', record.id), {
        id: record.id,
        pasienId: record.pasienId,
        kamarId: record.kamarId,
        nomorBed: record.nomorBed,
        tanggalMasuk: record.tanggalMasuk,
        tanggalKeluar: record.tanggalKeluar || '',
        keluhan: record.keluhan || '',
        diagnosis: record.diagnosis || '',
        catatanTambahan: record.catatanTambahan || '',
        pasienNamaFallback: record.pasienNamaFallback || '',
        pasienNikFallback: record.pasienNikFallback || '',
        pasienJenisKelaminFallback: record.pasienJenisKelaminFallback || '',
        kamarNamaFallback: record.kamarNamaFallback || '',
        createdBy: petugas.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        'success',
        'Rawat Inap Dicatat',
        `${record.pasienNamaFallback || 'Pasien'} ditempatkan di ${
          record.kamarNamaFallback || 'Kamar'
        } (Bed ${record.nomorBed}).`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  const handleUpdateRawatInap = async (updated: RawatInap) => {
    const path = `rawat_inap/${updated.id}`;
    try {
      await updateDoc(doc(db, 'rawat_inap', updated.id), {
        pasienId: updated.pasienId,
        kamarId: updated.kamarId,
        nomorBed: updated.nomorBed,
        tanggalMasuk: updated.tanggalMasuk,
        tanggalKeluar: updated.tanggalKeluar || '',
        keluhan: updated.keluhan || '',
        diagnosis: updated.diagnosis || '',
        catatanTambahan: updated.catatanTambahan || '',
        pasienNamaFallback: updated.pasienNamaFallback || '',
        pasienNikFallback: updated.pasienNikFallback || '',
        pasienJenisKelaminFallback: updated.pasienJenisKelaminFallback || '',
        kamarNamaFallback: updated.kamarNamaFallback || '',
        updatedAt: serverTimestamp(),
      });
      showToast(
        'success',
        'Data Rawat Inap Diperbarui',
        `Data rawat inap "${updated.pasienNamaFallback || 'Pasien'}" berhasil diperbarui.`
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  const handleDeleteRawatInap = async (id: string) => {
    const target = rawatInapList.find((ri) => ri.id === id);
    const path = `rawat_inap/${id}`;
    try {
      await deleteDoc(doc(db, 'rawat_inap', id));
      showToast(
        'delete',
        'Catatan Rawat Inap Dihapus',
        target?.pasienNamaFallback
          ? `Catatan rawat inap "${target.pasienNamaFallback}" telah dihapus.`
          : 'Catatan rawat inap berhasil dihapus.'
      );
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, path);
      } catch (wrapped) {
        setFatalError(
          wrapped instanceof Error ? wrapped : new Error(String(wrapped))
        );
      }
    }
  };

  // Auth loading / unauthenticated / pending state gates
  if (!authReady || (firebaseUser && !petugas)) {
    return <LoginView authLoading externalError={authError} />;
  }

  if (!firebaseUser || !petugas) {
    return <LoginView externalError={authError} />;
  }

  if (petugas.role === 'pending') {
    return (
      <LoginView
        pendingUser={petugas}
        externalError={authError}
        onLogoutPending={() => {
          void signOut(auth);
        }}
      />
    );
  }

  const pendingStaffCount = staffUsers.filter(
    (u) => u.role === 'pending'
  ).length;

  return (
    <div className="flex min-h-screen bg-[#EEF5FA] text-slate-900">
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={setActiveMenu}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        petugas={petugas}
        onLogout={handleRequestLogout}
        onOpenStaffAccess={() => setStaffAccessOpen(true)}
        pendingStaffCount={pendingStaffCount}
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
              {petugas.namaLengkap}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-5">
            {localSyncPlan && !migrationBannerDismissed && (
              <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 to-emerald-50/70 px-5 py-4 shadow-xs">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B2545] text-sky-200">
                    <CloudUpload className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B2545]">
                      Data Lokal Perangkat Ini Belum Tersinkron ({localSyncPlan.totalCount} data)
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Ditemukan data pasien, pengaturan kamar, atau riwayat keluhan lama di browser ini yang belum ada di database cloud. Sinkronkan sekarang agar data muncul di laptop maupun HP.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={migratingLocal}
                    onClick={() => void handleSyncLocalToCloud()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2 text-xs font-semibold text-white hover:bg-[#133A6B] disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        migratingLocal ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {migratingLocal
                        ? 'Menyinkronkan...'
                        : 'Sinkronkan Data Lama ke Cloud'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMigrationBannerDismissed(true)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-white/70 hover:text-slate-600 transition-colors"
                    aria-label="Tutup banner sinkronisasi"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {activeMenu === 'dashboard' && (
              <DashboardView
                pasienList={pasienList}
                kamarList={kamarList}
                rawatInapList={rawatInapList}
                petugasNama={petugas.namaLengkap}
                onNavigate={setActiveMenu}
              />
            )}

            {activeMenu === 'pasien' && (
              <PasienView
                pasienList={pasienList}
                rawatInapList={rawatInapList}
                onAddPasien={(p) => void handleAddPasien(p)}
                onUpdatePasien={(p) => void handleUpdatePasien(p)}
                onDeletePasien={(id) => void handleDeletePasien(id)}
              />
            )}

            {activeMenu === 'kamar' && (
              <KamarView
                kamarList={kamarList}
                pasienList={pasienList}
                rawatInapList={rawatInapList}
                onUpdateKamar={(k) => void handleUpdateKamar(k)}
              />
            )}

            {activeMenu === 'rawat-inap' && (
              <RawatInapView
                rawatInapList={rawatInapList}
                pasienList={pasienList}
                kamarList={kamarList}
                onAddRawatInap={(ri) => void handleAddRawatInap(ri)}
                onUpdateRawatInap={(ri) => void handleUpdateRawatInap(ri)}
                onDeleteRawatInap={(id) => void handleDeleteRawatInap(id)}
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

      <StaffAccessModal
        open={staffAccessOpen && petugas.role === 'admin'}
        currentUid={petugas.uid}
        users={staffUsers}
        updatingUid={updatingStaffUid}
        onChangeRole={(u, r) => void handleChangeStaffRole(u, r)}
        onClose={() => setStaffAccessOpen(false)}
      />

      <ConfirmModal
        open={logoutConfirmOpen}
        title="Konfirmasi Logout"
        message="Apakah Anda yakin ingin keluar?"
        confirmLabel="Ya"
        cancelLabel="Batal"
        variant="primary"
        onConfirm={() => void handleConfirmLogout()}
        onCancel={handleCancelLogout}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
