<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KartuQr;
use App\Models\Siswa;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class QrController extends Controller
{
    /**
     * GET /api/qr
     * Mengambil daftar siswa aktif + data kartu QR (bisa filter kelas_id atau search).
     */
    public function index(Request $request): JsonResponse
    {
        $query = Siswa::with(['kelas', 'kartuQr'])
            ->where('status', 'Aktif');

        if ($request->filled('kelas_id')) {
            $query->where('kelas_id', $request->kelas_id);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('nama', 'like', "%{$search}%")
                  ->orWhere('nis', 'like', "%{$search}%")
                  ->orWhere('nisn', 'like', "%{$search}%");
            });
        }

        return response()->json([
            'data' => $query->orderBy('nama')->get(),
        ]);
    }

    /**
     * POST /api/qr/generate
     * Generate atau perbarui kode QR untuk siswa terpilih (per siswa / per kelas / semua).
     */
    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'siswa_ids'   => ['nullable', 'array'],
            'siswa_ids.*' => ['exists:siswas,id'],
            'kelas_id'    => ['nullable', 'exists:kelas,id'],
            'all'         => ['nullable', 'boolean'],
            'regenerate'  => ['nullable', 'boolean'],
        ]);

        $query = Siswa::with(['kelas', 'kartuQr'])->where('status', 'Aktif');

        if (! empty($validated['siswa_ids'])) {
            $query->whereIn('id', $validated['siswa_ids']);
        } elseif (! empty($validated['kelas_id'])) {
            $query->where('kelas_id', $validated['kelas_id']);
        } elseif (empty($validated['all'])) {
            return response()->json([
                'message' => 'Pilih minimal satu siswa, kelas, atau aktifkan opsi semua siswa.',
            ], 422);
        }

        $siswas = $query->orderBy('nama')->get();
        $regenerate = (bool) ($validated['regenerate'] ?? false);

        foreach ($siswas as $siswa) {
            $kartu = $siswa->kartuQr;

            // Sudah punya kartu lengkap (kode + token) dan tidak minta regenerate:
            // tidak perlu diubah.
            if ($kartu && ! $regenerate && $kartu->qr_token) {
                continue;
            }

            $kodeQr = (! $kartu || $regenerate)
                ? 'SMPN2-' . $siswa->nis . '-' . Str::upper(Str::random(4))
                : $kartu->kode_qr;

            KartuQr::updateOrCreate(
                ['siswa_id' => $siswa->id],
                [
                    'kode_qr'          => $kodeQr,
                    'qr_token'         => (string) Str::uuid(),
                    'qr_active'        => true,
                    'token_expires_at' => null,
                    'tanggal_dibuat'   => $kartu->tanggal_dibuat ?? now(),
                ]
            );
        }

        return response()->json([
            'message' => 'QR Code berhasil diproses untuk ' . $siswas->count() . ' siswa.',
            'data'    => $siswas->fresh(['kelas', 'kartuQr']),
        ]);
    }
        public function show(Siswa $siswa): JsonResponse
    {
    return response()->json([
        'data' => $siswa->load(['kelas', 'kartuQr']),
    ]);
    }
}
