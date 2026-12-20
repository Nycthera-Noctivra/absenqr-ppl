<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Absensi;
use App\Models\KartuQr;
use App\Models\Kelas;
use App\Models\RiwayatKoreksi;
use App\Models\Siswa;
use App\Models\TahunAjaran;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AbsensiController extends Controller
{
    /**
     * ID kelas yang menjadi tanggung jawab pengguna sebagai wali kelas.
     * Null berarti tanpa batasan (operator).
     */
    private function waliKelasIds(Request $request): ?array
    {
        $user = $request->user();

        if (! $user || $user->role !== 'guru') {
            return null;
        }

        return $user->guru
            ? Kelas::where('wali_kelas_id', $user->guru->id)->pluck('id')->all()
            : [];
    }

    private function forbiddenWaliResponse(array $waliIds): JsonResponse
    {
        return response()->json([
            'message' => empty($waliIds)
                ? 'Akun Anda belum ditetapkan sebagai wali kelas, sehingga belum dapat mencatat absensi.'
                : 'Anda hanya dapat mencatat absensi untuk kelas wali Anda.',
        ], 403);
    }

    public function scan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'qr_token' => ['required', 'string'],
        ]);

        // 1. Cari kartu QR berdasarkan qr_token (QR baru) atau kode_qr (QR lama)
        $token = trim($validated['qr_token']);

        $kartu = KartuQr::with(['siswa.kelas'])
            ->where('qr_token', $token)
            ->orWhere('kode_qr', $token)
            ->first();

        if (! $kartu || ! $kartu->qr_active) {
            return response()->json([
                'message' => 'QR tidak valid atau sudah dinonaktifkan.',
            ], 404);
        }

        // 2. Cek masa berlaku token (jika memakai QR dinamis)
        if ($kartu->token_expires_at && now()->greaterThan($kartu->token_expires_at)) {
            return response()->json([
                'message' => 'QR Code sudah kedaluwarsa. Silakan generate ulang.',
            ], 422);
        }

        $siswa = $kartu->siswa;
        if (! $siswa || $siswa->status !== 'Aktif') {
            return response()->json([
                'message' => 'Siswa tidak berstatus Aktif.',
            ], 422);
        }

        // Guru hanya boleh mencatat siswa dari kelas yang ia ampu sebagai wali kelas.
        $waliIds = $this->waliKelasIds($request);
        if ($waliIds !== null && ! in_array($siswa->kelas_id, $waliIds, true)) {
            return $this->forbiddenWaliResponse($waliIds);
        }

        // 3. Cegah absen ganda pada hari yang sama
        $hariIni = now()->toDateString();
        $sudahAbsen = Absensi::where('siswa_id', $siswa->id)
            ->whereDate('tanggal', $hariIni)
            ->first();

        if ($sudahAbsen) {
            return response()->json([
                'message' => 'Siswa sudah absen hari ini.',
                'data'    => $sudahAbsen->load('siswa.kelas'),
            ], 409);
        }

        // 4. Ambil tahun ajaran aktif & guru yang login (jika ada)
        $tahunAjaran = TahunAjaran::where('status', 'Aktif')->first();
        $guruId = $request->user()?->guru?->id;

        // 5. Simpan absensi
        $absensi = Absensi::create([
            'siswa_id'        => $siswa->id,
            'guru_id'         => $guruId,
            'tahun_ajaran_id' => $tahunAjaran?->id,
            'tanggal'         => $hariIni,
            'status'          => 'Hadir',
            'jam_masuk'       => now()->format('H:i:s'),
            'metode'          => 'Scan QR',
        ]);
dispatch(fn () => app(\App\Services\WhatsappService::class)->kirimAbsensi($absensi))->afterResponse();
        return response()->json([
            'message' => 'Absensi berhasil dicatat!',
            'data'    => $absensi->load('siswa.kelas'),
        ], 201);
    }

    /**
     * GET /api/absensi/today
     * Mengambil daftar absensi hari ini (bisa filter kelas_id dan tanggal).
     */
    public function today(Request $request): JsonResponse
    {
        $tanggal = $request->input('tanggal', now()->toDateString());

        $query = Absensi::with(['siswa.kelas', 'guru.user'])
            ->whereDate('tanggal', $tanggal);

        // Guru hanya melihat absensi kelas wali yang menjadi tanggung jawabnya.
        $waliIds = $this->waliKelasIds($request);
        if ($waliIds !== null) {
            $query->whereHas('siswa', fn ($q) => $q->whereIn('kelas_id', $waliIds));
        }

        if ($request->filled('kelas_id')) {
            $kelasId = $request->kelas_id;
            $query->whereHas('siswa', fn ($q) => $q->where('kelas_id', $kelasId));
        }

        return response()->json([
            'tanggal' => $tanggal,
            'data'    => $query->orderBy('jam_masuk')->get(),
        ]);
    }

    /**
     * POST /api/absensi/manual
     * Input absensi manual (Sakit, Izin, Dispensasi, Alpa).
     */
    public function manual(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'siswa_id'   => ['required', 'exists:siswas,id'],
            'status'     => ['required', 'in:Sakit,Izin,Dispensasi,Alpa'],
            'keterangan' => ['nullable', 'string', 'max:250'],
            'tanggal'    => ['nullable', 'date'],
        ]);

        $tanggal = $validated['tanggal'] ?? now()->toDateString();

        // Guru hanya boleh mengisi absensi siswa dari kelas wali.
        $siswa = Siswa::find($validated['siswa_id']);
        $waliIds = $this->waliKelasIds($request);

        if ($waliIds !== null && (! $siswa || ! in_array($siswa->kelas_id, $waliIds, true))) {
            return $this->forbiddenWaliResponse($waliIds);
        }

        $sudahAda = Absensi::where('siswa_id', $validated['siswa_id'])
            ->whereDate('tanggal', $tanggal)
            ->first();

        if ($sudahAda) {
            return response()->json([
                'message' => 'Siswa sudah memiliki catatan absensi pada tanggal ini.',
                'data'    => $sudahAda->load('siswa.kelas'),
            ], 409);
        }

        $tahunAjaran = TahunAjaran::where('status', 'Aktif')->first();
        $guruId = $request->user()?->guru?->id;

        $absensi = Absensi::create([
            'siswa_id'        => $validated['siswa_id'],
            'guru_id'         => $guruId,
            'tahun_ajaran_id' => $tahunAjaran?->id,
            'tanggal'         => $tanggal,
            'status'          => $validated['status'],
            'jam_masuk'       => null,
            'metode'          => 'Manual',
            'keterangan'      => $validated['keterangan'] ?? null,
        ]);
dispatch(fn () => app(\App\Services\WhatsappService::class)->kirimAbsensi($absensi))->afterResponse();
        return response()->json([
            'message' => 'Absensi manual berhasil disimpan.',
            'data'    => $absensi->load('siswa.kelas'),
        ], 201);
    }

    /**
     * PATCH /api/absensi/{absensi}/koreksi
     * Koreksi status absensi oleh guru dengan alasan wajib dicatat di riwayat_koreksis.
     */
    public function koreksi(Request $request, Absensi $absensi): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:Hadir,Sakit,Izin,Dispensasi,Alpa'],
            'alasan' => ['required', 'string', 'max:250'],
        ]);

        $guruId = $request->user()?->guru?->id;

        $waliIds = $this->waliKelasIds($request);
        if ($waliIds !== null) {
            $absensi->loadMissing('siswa');
            $kelasId = $absensi->siswa?->kelas_id;

            if (! $kelasId || ! in_array($kelasId, $waliIds, true)) {
                return $this->forbiddenWaliResponse($waliIds);
            }
        }

        DB::transaction(function () use ($absensi, $validated, $guruId) {
            RiwayatKoreksi::create([
                'absensi_id'  => $absensi->id,
                'guru_id'     => $guruId,
                'status_lama' => $absensi->status,
                'status_baru' => $validated['status'],
                'alasan'      => $validated['alasan'],
                'waktu'       => now(),
            ]);

            $absensi->update([
                'status'     => $validated['status'],
                'jam_masuk'  => $validated['status'] === 'Hadir'
                    ? ($absensi->jam_masuk ?? now()->format('H:i:s'))
                    : null,
                'keterangan' => $validated['alasan'],
            ]);
        });
dispatch(fn () => app(\App\Services\WhatsappService::class)->kirimAbsensi($absensi))->afterResponse();
        return response()->json([
            'message' => 'Koreksi absensi berhasil disimpan.',
            'data'    => $absensi->fresh(['siswa.kelas', 'guru.user']),
        ]);
    }

    /**
     * GET /api/absensi/rekap
     * Rekap absensi harian per kelas dari data nyata di database.
     */
    public function rekap(Request $request): JsonResponse
    {
        $tanggal = $request->input('tanggal', now()->toDateString());

        $kelasList = Kelas::with(['waliKelas.user'])
            ->withCount(['siswas' => fn ($q) => $q->where('status', 'Aktif')])
            ->where('status', 'Aktif')
            ->orderBy('tingkat')
            ->orderBy('nama_kelas')
            ->get();

        $absensis = Absensi::with('siswa')
            ->whereDate('tanggal', $tanggal)
            ->get()
            ->groupBy(fn ($a) => $a->siswa?->kelas_id);

        $perKelas = $kelasList->map(function ($k) use ($absensis) {
            $rows = $absensis->get($k->id, collect());
            $hadir = $rows->where('status', 'Hadir')->count();
            $sakit = $rows->where('status', 'Sakit')->count();
            $izin = $rows->where('status', 'Izin')->count();
            $dispensasi = $rows->where('status', 'Dispensasi')->count();
            $alpa = $rows->where('status', 'Alpa')->count();
            $totalSiswa = (int) $k->siswas_count;
            $persentase = $totalSiswa > 0 ? round(($hadir / $totalSiswa) * 100, 1) : 0;

            return [
                'kelas_id'    => $k->id,
                'nama_kelas'  => $k->nama_kelas,
                'wali_kelas'  => $k->waliKelas?->user?->name ?? '—',
                'total_siswa' => $totalSiswa,
                'hadir'       => $hadir,
                'sakit'       => $sakit,
                'izin'        => $izin,
                'dispensasi'  => $dispensasi,
                'alpa'        => $alpa,
                'persentase'  => $persentase,
            ];
        });

        $totalSiswa = Siswa::where('status', 'Aktif')->count();

        // Tren 5 hari terakhir (termasuk hari ini)
        $hariMap = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        $weekly = collect(range(4, 0))->map(function ($offset) use ($tanggal, $totalSiswa, $hariMap) {
            $date = \Carbon\Carbon::parse($tanggal)->subDays($offset);
            $hadirHari = Absensi::whereDate('tanggal', $date->toDateString())
                ->where('status', 'Hadir')
                ->count();
            $pct = $totalSiswa > 0 ? round(($hadirHari / $totalSiswa) * 100, 1) : 0;

            return [
                'day'        => $hariMap[$date->dayOfWeek],
                'tanggal'    => $date->toDateString(),
                'persentase' => $pct,
                'is_today'   => $offset === 0,
            ];
        });

        return response()->json([
            'tanggal'   => $tanggal,
            'summary'   => [
                'total_siswa' => $totalSiswa,
                'total_kelas' => $kelasList->count(),
                'hadir'       => $perKelas->sum('hadir'),
                'sakit'       => $perKelas->sum('sakit'),
                'izin'        => $perKelas->sum('izin'),
                'dispensasi'  => $perKelas->sum('dispensasi'),
                'alpa'        => $perKelas->sum('alpa'),
            ],
            'per_kelas' => $perKelas,
            'weekly'    => $weekly,
        ]);
    }
}