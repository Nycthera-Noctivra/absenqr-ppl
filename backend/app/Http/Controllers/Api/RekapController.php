<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Absensi;
use App\Models\Kelas;
use App\Models\Siswa;
use App\Models\TahunAjaran;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Rekap absensi bulanan (matriks harian), per kelas, dan semester per siswa.
 *
 * Definisi "hari efektif": tanggal pada rentang yang dipilih yang memiliki
 * minimal satu catatan absensi di sekolah (semua kelas). Hari tanpa satu pun
 * catatan (Sabtu/Minggu, libur) otomatis tidak dihitung, sehingga tidak perlu
 * tabel hari libur.
 *
 * Persentase kehadiran = Hadir ÷ (jumlah siswa × hari efektif) × 100%.
 * Siswa yang tidak punya catatan pada hari efektif dihitung sebagai
 * "tanpa keterangan" (tidak dihitung Hadir, dan tidak otomatis menjadi Alpa).
 */
class RekapController extends Controller
{
    private const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    /**
     * ID kelas yang boleh dilihat pengguna. Null = semua kelas (operator).
     * Guru hanya melihat kelas yang ia menjadi wali kelasnya.
     */
    private function kelasDiizinkan(Request $request): ?array
    {
        $user = $request->user();

        if (!$user || $user->role !== 'guru') {
            return null;
        }

        return $user->guru
            ? Kelas::where('wali_kelas_id', $user->guru->id)->pluck('id')->all()
            : [];
    }

    private function tahunAjaran(Request $request): ?TahunAjaran
    {
        $request->validate(['tahun_ajaran_id' => ['nullable', 'exists:tahun_ajarans,id']]);

        if ($request->filled('tahun_ajaran_id')) {
            return TahunAjaran::find($request->input('tahun_ajaran_id'));
        }

        return TahunAjaran::where('status', 'Aktif')->latest('id')->first()
            ?? TahunAjaran::latest('id')->first();
    }

    /**
     * Rentang tanggal. Default: awal tahun ajaran sampai hari ini
     * (atau akhir tahun ajaran jika sudah lewat).
     *
     * @return array{0: Carbon, 1: Carbon}
     */
    private function rentang(Request $request, ?TahunAjaran $ta): array
    {
        $request->validate([
            'mulai' => ['nullable', 'date'],
            'selesai' => ['nullable', 'date', 'after_or_equal:mulai'],
        ]);

        $hariIni = now()->startOfDay();

        $mulai = $request->filled('mulai')
            ? Carbon::parse($request->input('mulai'))->startOfDay()
            : ($ta ? $ta->tanggal_mulai->copy()->startOfDay() : $hariIni->copy()->startOfMonth());

        if ($request->filled('selesai')) {
            $selesai = Carbon::parse($request->input('selesai'))->startOfDay();
        } elseif ($ta && $ta->tanggal_selesai->copy()->startOfDay()->lt($hariIni)) {
            $selesai = $ta->tanggal_selesai->copy()->startOfDay();
        } else {
            $selesai = $hariIni->copy();
        }

        if ($selesai->lt($mulai)) {
            $selesai = $mulai->copy();
        }

        return [$mulai, $selesai];
    }

    /**
     * Daftar tanggal efektif (Y-m-d) pada rentang, dihitung dari seluruh sekolah.
     *
     * @return string[]
     */
    private function hariEfektif(Carbon $mulai, Carbon $selesai): array
    {
        return Absensi::query()
            ->whereDate('tanggal', '>=', $mulai->toDateString())
            ->whereDate('tanggal', '<=', $selesai->toDateString())
            ->selectRaw('DATE(tanggal) as d')
            ->distinct()
            ->orderBy('d')
            ->pluck('d')
            ->map(fn($d) => Carbon::parse($d)->toDateString())
            ->all();
    }

    /**
     * Ubah hitungan per status menjadi ringkasan lengkap.
     *
     * @param  array<string,int>  $perStatus  contoh: ['Hadir' => 10, 'Sakit' => 2]
     * @param  int  $presensi  jumlah siswa × hari efektif
     */
    private function ringkas(array $perStatus, int $presensi): array
    {
        $hadir = (int) ($perStatus['Hadir'] ?? 0);
        $sakit = (int) ($perStatus['Sakit'] ?? 0);
        $izin = (int) ($perStatus['Izin'] ?? 0);
        $dispensasi = (int) ($perStatus['Dispensasi'] ?? 0);
        $alpa = (int) ($perStatus['Alpa'] ?? 0);
        $tercatat = $hadir + $sakit + $izin + $dispensasi + $alpa;

        return [
            'presensi' => $presensi,
            'hadir' => $hadir,
            'sakit' => $sakit,
            'izin' => $izin,
            'dispensasi' => $dispensasi,
            'alpa' => $alpa,
            'tanpa_keterangan' => max(0, $presensi - $tercatat),
            'persentase' => $presensi > 0
                ? min(100, round($hadir / $presensi * 100, 1))
                : 0.0,
        ];
    }

    private function jumlahkan(iterable $items): array
    {
        $perStatus = [
            'Hadir' => 0,
            'Sakit' => 0,
            'Izin' => 0,
            'Dispensasi' => 0,
            'Alpa' => 0,
        ];
        $presensi = 0;

        foreach ($items as $item) {
            $presensi += $item['presensi'];
            $perStatus['Hadir'] += $item['hadir'];
            $perStatus['Sakit'] += $item['sakit'];
            $perStatus['Izin'] += $item['izin'];
            $perStatus['Dispensasi'] += $item['dispensasi'];
            $perStatus['Alpa'] += $item['alpa'];
        }

        return $this->ringkas($perStatus, $presensi);
    }

    private function infoTahunAjaran(?TahunAjaran $ta): ?array
    {
        return $ta ? [
            'id' => $ta->id,
            'tahun' => $ta->tahun,
            'semester' => $ta->semester,
            'tanggal_mulai' => $ta->tanggal_mulai->toDateString(),
            'tanggal_selesai' => $ta->tanggal_selesai->toDateString(),
        ] : null;
    }

    private function forbidden(array $izin): JsonResponse
    {
        return response()->json([
            'message' => empty($izin)
                ? 'Akun Anda belum ditetapkan sebagai wali kelas.'
                : 'Anda hanya dapat melihat rekap kelas wali Anda.',
        ], 403);
    }

    /**
     * GET /api/absensi/rekap/kelas
     * Perbandingan kehadiran antar kelas pada satu rentang tanggal.
     * Query: tahun_ajaran_id, mulai, selesai.
     */
    public function perKelas(Request $request): JsonResponse
    {
        $ta = $this->tahunAjaran($request);
        [$mulai, $selesai] = $this->rentang($request, $ta);
        $hari = $this->hariEfektif($mulai, $selesai);
        $n = count($hari);

        $izin = $this->kelasDiizinkan($request);

        $kelasList = Kelas::with('waliKelas.user')
            ->withCount(['siswas' => fn($q) => $q->where('status', 'Aktif')])
            ->when($ta, fn($q) => $q->where('tahun_ajaran_id', $ta->id))
            ->when($izin !== null, fn($q) => $q->whereIn('id', $izin))
            ->orderBy('tingkat')
            ->orderBy('nama_kelas')
            ->get();

        $hitungan = Absensi::query()
            ->join('siswas', 'siswas.id', '=', 'absensis.siswa_id')
            ->whereIn('siswas.kelas_id', $kelasList->pluck('id'))
            ->whereDate('absensis.tanggal', '>=', $mulai->toDateString())
            ->whereDate('absensis.tanggal', '<=', $selesai->toDateString())
            ->selectRaw('siswas.kelas_id as kelas_id, absensis.status as status, COUNT(*) as total')
            ->groupBy('siswas.kelas_id', 'absensis.status')
            ->get()
            ->groupBy('kelas_id')
            ->map(fn($g) => $g->pluck('total', 'status')->all());

        $perKelas = $kelasList->map(function ($k) use ($hitungan, $n) {
            $totalSiswa = (int) $k->siswas_count;

            return [
                'kelas_id' => $k->id,
                'nama_kelas' => $k->nama_kelas,
                'tingkat' => $k->tingkat,
                'wali_kelas' => $k->waliKelas?->user?->name ?? '—',
                'total_siswa' => $totalSiswa,
            ] + $this->ringkas($hitungan->get($k->id, []), $totalSiswa * $n);
        })->values();

        // Kelas tanpa presensi (kosong) tidak ikut dibandingkan.
        $pembanding = $perKelas->filter(fn($k) => $k['presensi'] > 0);
        $tertinggi = $pembanding->sortByDesc('persentase')->first();
        $terendah = $pembanding->sortBy('persentase')->first();

        return response()->json([
            'tahun_ajaran' => $this->infoTahunAjaran($ta),
            'periode' => [
                'mulai' => $mulai->toDateString(),
                'selesai' => $selesai->toDateString(),
                'hari_efektif' => $n,
            ],
            'summary' => ['total_siswa' => (int) $perKelas->sum('total_siswa'), 'total_kelas' => $perKelas->count()]
                + $this->jumlahkan($perKelas),
            'per_kelas' => $perKelas,
            'tertinggi' => $tertinggi,
            'perlu_perhatian' => $terendah && $tertinggi && $terendah['kelas_id'] !== $tertinggi['kelas_id']
                ? $terendah
                : null,
        ]);
    }

    /**
     * GET /api/absensi/rekap/semester
     * Rekap kehadiran tiap siswa dalam satu kelas pada rentang tanggal
     * (default: satu semester / tahun ajaran).
     * Query: kelas_id (wajib), tahun_ajaran_id, mulai, selesai.
     */
    public function semester(Request $request): JsonResponse
    {
        $request->validate(['kelas_id' => ['required', 'exists:kelas,id']]);

        $izin = $this->kelasDiizinkan($request);
        $kelasId = (int) $request->input('kelas_id');

        if ($izin !== null && !in_array($kelasId, $izin, true)) {
            return $this->forbidden($izin);
        }

        $kelas = Kelas::with(['waliKelas.user', 'tahunAjaran'])->findOrFail($kelasId);
        $ta = $request->filled('tahun_ajaran_id') ? $this->tahunAjaran($request) : $kelas->tahunAjaran;
        [$mulai, $selesai] = $this->rentang($request, $ta);
        $hari = $this->hariEfektif($mulai, $selesai);
        $n = count($hari);

        $siswas = Siswa::where('kelas_id', $kelas->id)
            ->where('status', 'Aktif')
            ->orderBy('nama')
            ->get(['id', 'nis', 'nisn', 'nama']);

        $hitungan = Absensi::query()
            ->whereIn('siswa_id', $siswas->pluck('id'))
            ->whereDate('tanggal', '>=', $mulai->toDateString())
            ->whereDate('tanggal', '<=', $selesai->toDateString())
            ->selectRaw('siswa_id, status, COUNT(*) as total')
            ->groupBy('siswa_id', 'status')
            ->get()
            ->groupBy('siswa_id')
            ->map(fn($g) => $g->pluck('total', 'status')->all());

        $rows = $siswas->map(fn($s) => [
            'siswa_id' => $s->id,
            'nama' => $s->nama,
            'nis' => $s->nis,
            'nisn' => $s->nisn,
        ] + $this->ringkas($hitungan->get($s->id, []), $n))->values();

        return response()->json([
            'kelas' => [
                'id' => $kelas->id,
                'nama_kelas' => $kelas->nama_kelas,
                'wali_kelas' => $kelas->waliKelas?->user?->name ?? '—',
            ],
            'tahun_ajaran' => $this->infoTahunAjaran($ta),
            'periode' => [
                'mulai' => $mulai->toDateString(),
                'selesai' => $selesai->toDateString(),
                'hari_efektif' => $n,
            ],
            'summary' => ['total_siswa' => $rows->count()] + $this->jumlahkan($rows),
            'siswa' => $rows,
        ]);
    }

    /**
     * GET /api/absensi/rekap/bulanan
     * Matriks kehadiran harian satu kelas dalam satu bulan.
     * Query: bulan (YYYY-MM, default bulan ini), kelas_id (default kelas pertama).
     */
    public function bulanan(Request $request): JsonResponse
    {
        $request->validate([
            'bulan' => ['nullable', 'date_format:Y-m'],
            'kelas_id' => ['nullable', 'exists:kelas,id'],
        ]);

        $awal = Carbon::createFromFormat('!Y-m', $request->input('bulan', now()->format('Y-m')));
        $akhir = $awal->copy()->endOfMonth()->startOfDay();

        $izin = $this->kelasDiizinkan($request);

        if ($request->filled('kelas_id')) {
            $kelasId = (int) $request->input('kelas_id');

            if ($izin !== null && !in_array($kelasId, $izin, true)) {
                return $this->forbidden($izin);
            }

            $kelas = Kelas::with(['waliKelas.user', 'tahunAjaran'])->findOrFail($kelasId);
        } else {
            $kelas = Kelas::with(['waliKelas.user', 'tahunAjaran'])
                ->when($izin !== null, fn($q) => $q->whereIn('id', $izin))
                ->where('status', 'Aktif')
                ->orderBy('tingkat')
                ->orderBy('nama_kelas')
                ->first();

            if (!$kelas) {
                return response()->json([
                    'message' => $izin !== null && empty($izin)
                        ? 'Akun Anda belum ditetapkan sebagai wali kelas.'
                        : 'Belum ada kelas aktif.',
                ], 422);
            }
        }

        $efektif = array_flip($this->hariEfektif($awal, $akhir));
        $hariIni = now()->startOfDay();

        $hari = [];
        for ($d = $awal->copy(); $d->lte($akhir); $d->addDay()) {
            $tgl = $d->toDateString();
            $hari[] = [
                'tanggal' => $tgl,
                'hari' => $d->day,
                'nama_hari' => self::NAMA_HARI[$d->dayOfWeek],
                'akhir_pekan' => $d->isWeekend(),
                'efektif' => isset($efektif[$tgl]),
                'berlangsung' => $d->lte($hariIni),
            ];
        }
        $n = count($efektif);

        $siswas = Siswa::where('kelas_id', $kelas->id)
            ->where('status', 'Aktif')
            ->orderBy('nama')
            ->get(['id', 'nis', 'nisn', 'nama']);

        $catatan = Absensi::query()
            ->whereIn('siswa_id', $siswas->pluck('id'))
            ->whereDate('tanggal', '>=', $awal->toDateString())
            ->whereDate('tanggal', '<=', $akhir->toDateString())
            ->get(['siswa_id', 'tanggal', 'status'])
            ->groupBy('siswa_id');

        $rows = $siswas->map(function ($s) use ($catatan, $n) {
            $milik = $catatan->get($s->id, collect());
            $perStatus = $milik->countBy('status')->all();

            return [
                'siswa_id' => $s->id,
                'nama' => $s->nama,
                'nis' => $s->nis,
                'nisn' => $s->nisn,
                'status' => $milik->mapWithKeys(
                    fn($a) => [$a->tanggal->toDateString() => $a->status]
                )->all(),
            ] + $this->ringkas($perStatus, $n);
        })->values();

        return response()->json([
            'bulan' => $awal->format('Y-m'),
            'kelas' => [
                'id' => $kelas->id,
                'nama_kelas' => $kelas->nama_kelas,
                'wali_kelas' => $kelas->waliKelas?->user?->name ?? '—',
            ],
            'tahun_ajaran' => $this->infoTahunAjaran($kelas->tahunAjaran),
            'hari_efektif' => $n,
            'hari' => $hari,
            'summary' => ['total_siswa' => $rows->count()] + $this->jumlahkan($rows),
            'siswa' => $rows,
        ]);
    }
}