// Klien API kecil untuk backend Laravel (absenqr-backend).
// Semua request otomatis membawa Bearer Token hasil login.

export const API_BASE = "http://127.0.0.1:8000/api";

export type ApiUser = {
  id: number;
  name: string;
  username: string;
  email: string;
  role: "operator" | "guru";
  no_whatsapp: string | null;
  jenis_kelamin: "L" | "P" | null;
  status: string;
  guru?: {
    id: number;
    nip?: string | null;
    kelas_wali?: ApiKelas[];
    kelas_diampu?: ApiKelas[];
  } | null;
};

export type ApiTahunAjaran = {
  id: number;
  tahun: string;
  semester: "Ganjil" | "Genap";
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: string;
  kelas_count?: number;
};

export type ApiKelas = {
  id: number;
  tahun_ajaran_id: number;
  wali_kelas_id: number | null;
  nama_kelas: string;
  tingkat: "VII" | "VIII" | "IX";
  status: string;
  siswas_count?: number;
  tahun_ajaran?: ApiTahunAjaran;
  wali_kelas?: ApiGuru | null;
  guru_pengampu?: ApiGuru[];
};

export type ApiGuru = {
  id: number;
  user_id: number;
  nip: string | null;
  user?: ApiUser;
  kelas_wali?: ApiKelas[];
  kelas_diampu?: ApiKelas[];
};

export type ApiSiswa = {
  id: number;
  kelas_id: number;
  nis: string;
  nisn: string;
  nama: string;
  jenis_kelamin: "L" | "P";
  nama_wali: string;
  whatsapp_wali: string;
  status: string;
  kelas?: ApiKelas;
  kartu_qr?: {
  kode_qr: string;
  qr_token?: string | null;
  qr_active?: boolean;
  } | null;
};

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = sessionStorage.getItem("token");
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  let payload: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token) {
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("role");
    }
    const body = (payload ?? {}) as { message?: string; errors?: Record<string, string[]> };
    throw new ApiError(
      body.message || `Permintaan gagal (${res.status}).`,
      res.status,
      body.errors,
    );
  }

  return payload as T;
}

export const api = request;

export async function apiList<T>(path: string): Promise<T[]> {
  const result = await request<{ data: T[] }>(path);
  return result.data;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.errors) {
      const first = Object.values(error.errors)[0]?.[0];
      if (first) return first;
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan. Coba lagi.";
}
