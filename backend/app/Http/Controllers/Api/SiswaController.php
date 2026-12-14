<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KartuQr;
use App\Models\Siswa;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SiswaController extends Controller
{
    // GET /api/siswas -> Menampilkan daftar siswa
    public function index(Request $request): JsonResponse
    {
        $query = Siswa::with(['kelas', 'kartuQr']);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('nama', 'like', "%{$search}%")
                  ->orWhere('nis', 'like', "%{$search}%")
                  ->orWhere('nisn', 'like', "%{$search}%");
            });
        }

        if ($request->filled('kelas_id')) {
            $query->where('kelas_id', $request->kelas_id);
        }

        return response()->json([
            'data' => $query->orderBy('nama')->get(),
        ]);
    }

    // POST /api/siswas -> Tambah siswa baru + otomatis buatkan Kartu QR
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'kelas_id'      => ['required', 'exists:kelas,id'],
            'nis'           => ['required', 'string', 'max:20', 'unique:siswas,nis'],
            'nisn'          => ['required', 'string', 'max:15', 'unique:siswas,nisn'],
            'nama'          => ['required', 'string', 'max:255'],
            'jenis_kelamin' => ['required', 'in:L,P'],
            'nama_wali'     => ['required', 'string', 'max:255'],
            'whatsapp_wali' => ['required', 'string', 'max:20'],
            'status'        => ['nullable', 'in:Aktif,Lulus,Pindah,Tinggal Kelas'],
        ]);

        $siswa = Siswa::create([
            ...$validated,
            'status' => $validated['status'] ?? 'Aktif',
        ]);

        // Otomatis buatkan kode QR unik untuk siswa baru
        KartuQr::create([
            'siswa_id'       => $siswa->id,
            'kode_qr'        => 'SMPN2-' . $siswa->nis,
            'qr_token'       => (string) Str::uuid(),
            'qr_active'      => true,
            'tanggal_dibuat' => now(),
        ]);

        return response()->json([
            'message' => 'Siswa berhasil ditambahkan.',
            'data'    => $siswa->load(['kelas', 'kartuQr']),
        ], 201);
    }

    // GET /api/siswas/{id} -> Detail 1 siswa
    public function show(Siswa $siswa): JsonResponse
    {
        return response()->json([
            'data' => $siswa->load(['kelas', 'kartuQr']),
        ]);
    }

    // PUT /api/siswas/{id} -> Edit data siswa
    public function update(Request $request, Siswa $siswa): JsonResponse
    {
        $validated = $request->validate([
            'kelas_id'      => ['sometimes', 'exists:kelas,id'],
            'nis'           => ['sometimes', 'string', 'max:20', 'unique:siswas,nis,' . $siswa->id],
            'nisn'          => ['sometimes', 'string', 'max:15', 'unique:siswas,nisn,' . $siswa->id],
            'nama'          => ['sometimes', 'string', 'max:255'],
            'jenis_kelamin' => ['sometimes', 'in:L,P'],
            'nama_wali'     => ['sometimes', 'string', 'max:255'],
            'whatsapp_wali' => ['sometimes', 'string', 'max:20'],
            'status'        => ['sometimes', 'in:Aktif,Lulus,Pindah,Tinggal Kelas'],
        ]);

        $siswa->update($validated);

        return response()->json([
            'message' => 'Data siswa berhasil diperbarui.',
            'data'    => $siswa->load(['kelas', 'kartuQr']),
        ]);
    }

    // DELETE /api/siswas/{id} -> Hapus siswa
    public function destroy(Siswa $siswa): JsonResponse
    {
        $siswa->delete();

        return response()->json([
            'message' => 'Data siswa berhasil dihapus.',
        ]);
    }
}