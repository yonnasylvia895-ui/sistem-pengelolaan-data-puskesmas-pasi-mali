import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  INITIAL_KAMAR,
  INITIAL_PASIEN,
  INITIAL_RAWAT_INAP,
  STORAGE_KEYS,
} from '../data/seedData';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { Kamar, Pasien, RawatInap } from '../types';
import { generateId, getTodayIso } from './format';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

export function readLocalStorageOnly<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sanitizeId(rawId: unknown, prefix: string): string {
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim();
    if (trimmed.length >= 1 && trimmed.length <= 128 && VALID_ID_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return generateId(prefix);
}

export function sanitizePasien(p: Pasien): Pasien {
  const digitsNik = (p.nik || '').replace(/\D/g, '');
  const validNik = digitsNik.length === 16 ? digitsNik : '';
  let nama = (p.nama || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  if (nama.length < 2) {
    nama = `${nama || 'Pasien'} Puskesmas`.slice(0, 120);
  }
  const jenisKelamin =
    p.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki';
  const tanggalLahir = ISO_DATE_RE.test(p.tanggalLahir || '')
    ? p.tanggalLahir
    : '1990-01-01';
  const alamat = ((p.alamat || '').trim() || '-').slice(0, 300);
  let nomorTelepon = (p.nomorTelepon || '').trim().slice(0, 25);
  if (nomorTelepon.length < 6) {
    nomorTelepon = (nomorTelepon || '080000').padEnd(6, '0');
  }

  return {
    id: sanitizeId(p.id, 'psn'),
    nik: validNik,
    nama,
    jenisKelamin,
    tanggalLahir,
    alamat,
    nomorTelepon,
  };
}

export function sanitizeKamarList(list: Kamar[] | null): Kamar[] {
  const pria = Array.isArray(list)
    ? list.find((k) => k.id === 'kmr-pria')
    : undefined;
  const wanita = Array.isArray(list)
    ? list.find((k) => k.id === 'kmr-wanita')
    : undefined;

  const clampBed = (val: unknown, fallback: number): number => {
    if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
    return Math.min(50, Math.max(1, Math.round(val)));
  };

  return [
    {
      id: 'kmr-pria',
      namaKamar: 'Kamar Pria',
      untukJenisKelamin: 'Laki-laki',
      jumlahBed: clampBed(pria?.jumlahBed, INITIAL_KAMAR[0].jumlahBed),
    },
    {
      id: 'kmr-wanita',
      namaKamar: 'Kamar Wanita',
      untukJenisKelamin: 'Perempuan',
      jumlahBed: clampBed(wanita?.jumlahBed, INITIAL_KAMAR[1].jumlahBed),
    },
  ];
}

export function sanitizeRawatInap(
  ri: RawatInap,
  pasienMap: Map<string, Pasien>
): RawatInap {
  const id = sanitizeId(ri.id, 'ri');
  const pasienId = sanitizeId(ri.pasienId, 'psn');
  const pasien = pasienMap.get(pasienId);
  const kamarId = ri.kamarId === 'kmr-wanita' ? 'kmr-wanita' : 'kmr-pria';
  const kamarNama = kamarId === 'kmr-wanita' ? 'Kamar Wanita' : 'Kamar Pria';
  const rawBed = Number(ri.nomorBed);
  const nomorBed = Number.isNaN(rawBed)
    ? 1
    : Math.min(50, Math.max(1, Math.round(rawBed)));
  const tanggalMasuk = ISO_DATE_RE.test(ri.tanggalMasuk || '')
    ? ri.tanggalMasuk
    : getTodayIso();
  const tanggalKeluar = ISO_DATE_RE.test(ri.tanggalKeluar || '')
    ? ri.tanggalKeluar
    : '';

  const fallbackGender =
    pasien?.jenisKelamin ||
    (ri.pasienJenisKelaminFallback === 'Laki-laki' ||
    ri.pasienJenisKelaminFallback === 'Perempuan'
      ? ri.pasienJenisKelaminFallback
      : '');

  return {
    id,
    pasienId,
    kamarId,
    nomorBed,
    tanggalMasuk,
    tanggalKeluar,
    keluhan: (ri.keluhan || '').trim().slice(0, 1000),
    diagnosis: (ri.diagnosis || '').trim().slice(0, 500),
    catatanTambahan: (ri.catatanTambahan || '').trim().slice(0, 1000),
    pasienNamaFallback: (
      pasien?.nama ||
      ri.pasienNamaFallback ||
      'Pasien'
    ).slice(0, 120),
    pasienNikFallback: (
      pasien?.nik ||
      ri.pasienNikFallback ||
      ''
    )
      .replace(/\D/g, '')
      .slice(0, 16),
    pasienJenisKelaminFallback: fallbackGender || undefined,
    kamarNamaFallback: (ri.kamarNamaFallback || kamarNama).slice(0, 50),
  };
}

export interface LocalSyncPlan {
  kamarToSync: Kamar[];
  pasienToCreate: Pasien[];
  pasienToUpdate: Pasien[];
  rawatInapToCreate: RawatInap[];
  rawatInapToUpdate: RawatInap[];
  totalCount: number;
}

export function getInitialLocalSeedPayload(): {
  kamar: Kamar[];
  pasien: Pasien[];
  rawatInap: RawatInap[];
  fromLocalStorage: boolean;
} {
  const localPasien = readLocalStorageOnly<Pasien[]>(STORAGE_KEYS.PASIEN);
  const localKamar = readLocalStorageOnly<Kamar[]>(STORAGE_KEYS.KAMAR);
  const localRawatInap = readLocalStorageOnly<RawatInap[]>(
    STORAGE_KEYS.RAWAT_INAP
  );

  const hasLocalData =
    (Array.isArray(localPasien) && localPasien.length > 0) ||
    (Array.isArray(localRawatInap) && localRawatInap.length > 0);

  const rawPasien =
    Array.isArray(localPasien) && localPasien.length > 0
      ? localPasien
      : INITIAL_PASIEN;
  const pasien = rawPasien.map(sanitizePasien);
  const pasienMap = new Map(pasien.map((p) => [p.id, p]));

  const kamar = sanitizeKamarList(localKamar);

  const rawRi =
    Array.isArray(localRawatInap) && localRawatInap.length > 0
      ? localRawatInap
      : hasLocalData
      ? []
      : INITIAL_RAWAT_INAP;

  const rawatInap: RawatInap[] = [];
  for (const item of rawRi) {
    const clean = sanitizeRawatInap(item, pasienMap);
    if (!pasienMap.has(clean.pasienId)) {
      const recovered = sanitizePasien({
        id: clean.pasienId,
        nik: clean.pasienNikFallback || '',
        nama: clean.pasienNamaFallback || 'Pasien Lama',
        jenisKelamin:
          clean.pasienJenisKelaminFallback ||
          (clean.kamarId === 'kmr-wanita' ? 'Perempuan' : 'Laki-laki'),
        tanggalLahir: '1990-01-01',
        alamat: '-',
        nomorTelepon: '080000',
      });
      pasien.push(recovered);
      pasienMap.set(recovered.id, recovered);
    }
    rawatInap.push(clean);
  }

  return {
    kamar,
    pasien,
    rawatInap,
    fromLocalStorage: hasLocalData,
  };
}

export function detectLocalMigrationPlan(
  cloudPasien: Pasien[],
  cloudKamar: Kamar[],
  cloudRawatInap: RawatInap[]
): LocalSyncPlan {
  const localPasienRaw = readLocalStorageOnly<Pasien[]>(STORAGE_KEYS.PASIEN);
  const localKamarRaw = readLocalStorageOnly<Kamar[]>(STORAGE_KEYS.KAMAR);
  const localRiRaw = readLocalStorageOnly<RawatInap[]>(STORAGE_KEYS.RAWAT_INAP);

  const cloudPasienMap = new Map(cloudPasien.map((p) => [p.id, p]));
  const cloudKamarMap = new Map(cloudKamar.map((k) => [k.id, k]));
  const cloudRiMap = new Map(cloudRawatInap.map((ri) => [ri.id, ri]));

  const initialPasienMap = new Map(INITIAL_PASIEN.map((p) => [p.id, p]));
  const initialKamarMap = new Map(INITIAL_KAMAR.map((k) => [k.id, k]));
  const initialRiMap = new Map(INITIAL_RAWAT_INAP.map((ri) => [ri.id, ri]));

  const kamarToSync: Kamar[] = [];
  if (Array.isArray(localKamarRaw)) {
    for (const k of sanitizeKamarList(localKamarRaw)) {
      const cloudK = cloudKamarMap.get(k.id);
      const initK = initialKamarMap.get(k.id);
      if (!cloudK) {
        kamarToSync.push(k);
      } else if (
        initK &&
        cloudK.jumlahBed === initK.jumlahBed &&
        k.jumlahBed !== initK.jumlahBed
      ) {
        kamarToSync.push(k);
      }
    }
  }

  const pasienToCreate: Pasien[] = [];
  const pasienToUpdate: Pasien[] = [];
  const combinedPasienMap = new Map<string, Pasien>(cloudPasienMap);

  if (Array.isArray(localPasienRaw)) {
    for (const raw of localPasienRaw) {
      const clean = sanitizePasien(raw);
      const cloudP = cloudPasienMap.get(clean.id);
      const initP = initialPasienMap.get(clean.id);
      if (!cloudP) {
        pasienToCreate.push(clean);
        combinedPasienMap.set(clean.id, clean);
      } else if (
        initP &&
        cloudP.nama === initP.nama &&
        cloudP.alamat === initP.alamat &&
        cloudP.nomorTelepon === initP.nomorTelepon &&
        (clean.nama !== initP.nama ||
          clean.alamat !== initP.alamat ||
          clean.nomorTelepon !== initP.nomorTelepon ||
          (clean.nik || '') !== (initP.nik || ''))
      ) {
        pasienToUpdate.push(clean);
        combinedPasienMap.set(clean.id, clean);
      }
    }
  }

  const rawatInapToCreate: RawatInap[] = [];
  const rawatInapToUpdate: RawatInap[] = [];

  if (Array.isArray(localRiRaw)) {
    for (const raw of localRiRaw) {
      const clean = sanitizeRawatInap(raw, combinedPasienMap);
      const cloudRi = cloudRiMap.get(clean.id);
      const initRi = initialRiMap.get(clean.id);

      const ensureParentPasien = () => {
        if (!combinedPasienMap.has(clean.pasienId)) {
          const recovered = sanitizePasien({
            id: clean.pasienId,
            nik: clean.pasienNikFallback || '',
            nama: clean.pasienNamaFallback || 'Pasien Lama',
            jenisKelamin:
              clean.pasienJenisKelaminFallback ||
              (clean.kamarId === 'kmr-wanita' ? 'Perempuan' : 'Laki-laki'),
            tanggalLahir: '1990-01-01',
            alamat: '-',
            nomorTelepon: '080000',
          });
          pasienToCreate.push(recovered);
          combinedPasienMap.set(recovered.id, recovered);
        }
      };

      if (!cloudRi) {
        ensureParentPasien();
        rawatInapToCreate.push(clean);
      } else {
        const cloudLacksNotes =
          !(cloudRi.keluhan || '').trim() &&
          !(cloudRi.diagnosis || '').trim() &&
          !(cloudRi.catatanTambahan || '').trim();
        const localHasNotes =
          Boolean((clean.keluhan || '').trim()) ||
          Boolean((clean.diagnosis || '').trim()) ||
          Boolean((clean.catatanTambahan || '').trim());
        const localHasDischargeWhileCloudActive =
          Boolean(clean.tanggalKeluar) &&
          !cloudRi.tanggalKeluar &&
          Boolean(initRi && !initRi.tanggalKeluar);

        if ((cloudLacksNotes && localHasNotes) || localHasDischargeWhileCloudActive) {
          rawatInapToUpdate.push({
            ...cloudRi,
            keluhan: clean.keluhan || cloudRi.keluhan || '',
            diagnosis: clean.diagnosis || cloudRi.diagnosis || '',
            catatanTambahan:
              clean.catatanTambahan || cloudRi.catatanTambahan || '',
            tanggalKeluar: clean.tanggalKeluar || cloudRi.tanggalKeluar || '',
          });
        }
      }
    }
  }

  const totalCount =
    kamarToSync.length +
    pasienToCreate.length +
    pasienToUpdate.length +
    rawatInapToCreate.length +
    rawatInapToUpdate.length;

  return {
    kamarToSync,
    pasienToCreate,
    pasienToUpdate,
    rawatInapToCreate,
    rawatInapToUpdate,
    totalCount,
  };
}

export async function writeBatchOperations(
  operations: Array<(batch: ReturnType<typeof writeBatch>) => void>,
  pathContext: string
): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
    const chunk = operations.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const apply of chunk) {
      apply(batch);
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pathContext);
    }
  }
}

export async function commitSeedOrMigration(
  plan: LocalSyncPlan,
  uid: string,
  writeSeedMeta: boolean
): Promise<void> {
  // Phase 1: Kamar + Pasien must be committed BEFORE RawatInap so exists() rules pass
  const phase1Ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const k of plan.kamarToSync) {
    phase1Ops.push((batch) => {
      batch.set(doc(db, 'kamar', k.id), {
        id: k.id,
        namaKamar: k.namaKamar,
        untukJenisKelamin: k.untukJenisKelamin,
        jumlahBed: k.jumlahBed,
        updatedAt: serverTimestamp(),
      });
    });
  }

  for (const p of plan.pasienToCreate) {
    phase1Ops.push((batch) => {
      batch.set(doc(db, 'pasien', p.id), {
        id: p.id,
        nik: p.nik || '',
        nama: p.nama,
        jenisKelamin: p.jenisKelamin,
        tanggalLahir: p.tanggalLahir,
        alamat: p.alamat,
        nomorTelepon: p.nomorTelepon,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  }

  for (const p of plan.pasienToUpdate) {
    phase1Ops.push((batch) => {
      batch.update(doc(db, 'pasien', p.id), {
        nik: p.nik || '',
        nama: p.nama,
        jenisKelamin: p.jenisKelamin,
        tanggalLahir: p.tanggalLahir,
        alamat: p.alamat,
        nomorTelepon: p.nomorTelepon,
        updatedAt: serverTimestamp(),
      });
    });
  }

  if (phase1Ops.length > 0) {
    await writeBatchOperations(phase1Ops, 'kamar/pasien');
  }

  // Phase 2: RawatInap + optional meta/seed sentinel
  const phase2Ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  for (const ri of plan.rawatInapToCreate) {
    phase2Ops.push((batch) => {
      batch.set(doc(db, 'rawat_inap', ri.id), {
        id: ri.id,
        pasienId: ri.pasienId,
        kamarId: ri.kamarId,
        nomorBed: ri.nomorBed,
        tanggalMasuk: ri.tanggalMasuk,
        tanggalKeluar: ri.tanggalKeluar || '',
        keluhan: ri.keluhan || '',
        diagnosis: ri.diagnosis || '',
        catatanTambahan: ri.catatanTambahan || '',
        pasienNamaFallback: ri.pasienNamaFallback || '',
        pasienNikFallback: ri.pasienNikFallback || '',
        pasienJenisKelaminFallback: ri.pasienJenisKelaminFallback || '',
        kamarNamaFallback: ri.kamarNamaFallback || '',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  }

  for (const ri of plan.rawatInapToUpdate) {
    phase2Ops.push((batch) => {
      batch.update(doc(db, 'rawat_inap', ri.id), {
        pasienId: ri.pasienId,
        kamarId: ri.kamarId,
        nomorBed: ri.nomorBed,
        tanggalMasuk: ri.tanggalMasuk,
        tanggalKeluar: ri.tanggalKeluar || '',
        keluhan: ri.keluhan || '',
        diagnosis: ri.diagnosis || '',
        catatanTambahan: ri.catatanTambahan || '',
        pasienNamaFallback: ri.pasienNamaFallback || '',
        pasienNikFallback: ri.pasienNikFallback || '',
        pasienJenisKelaminFallback: ri.pasienJenisKelaminFallback || '',
        kamarNamaFallback: ri.kamarNamaFallback || '',
        updatedAt: serverTimestamp(),
      });
    });
  }

  if (writeSeedMeta) {
    phase2Ops.push((batch) => {
      batch.set(doc(db, 'meta', 'seed'), {
        id: 'seed',
        seededBy: uid,
        seededAt: serverTimestamp(),
      });
    });
  }

  if (phase2Ops.length > 0) {
    await writeBatchOperations(phase2Ops, 'rawat_inap');
  }
}
