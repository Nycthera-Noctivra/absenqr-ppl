<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KartuQr;
use App\Models\Kelas;
use App\Models\Siswa;
use App\Models\TahunAjaran;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\IOFactory;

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
    
    private function parseFile(UploadedFile $file): array
{
    $sheet = IOFactory::load($file->getRealPath())->getActiveSheet();
    $rows  = $sheet->toArray(null, true, true, false);

    if (count($rows) < 2) {
        return [];
    }

    $header = array_map(function ($h) {
        $h = preg_replace('/^\xEF\xBB\xBF/', '', (string) $h);

        return strtolower(trim($h));
    }, array_shift($rows));

    $aliases = [
        'nis'            => ['nis'],
        'nisn'           => ['nisn'],
        'nama'           => ['nama', 'nama siswa'],
        'jenis_kelamin'  => ['jenis kelamin', 'jk'],
        'nama_wali'      => ['nama wali', 'wali'],
        'whatsapp_wali'  => ['whatsapp wali', 'wa wali', 'no wa'],
        'kelas'          => ['kelas', 'rombel'],
    ];

    $index = [];
    foreach ($aliases as $field => $names) {
        foreach ($names as $name) {
            $pos = array_search($name, $header, true);
            if ($pos !== false) {
                $index[$field] = $pos;
                break;
            }
        }
        if (! isset($index[$field])) {
            throw new \InvalidArgumentException("Kolom '{$field}' tidak ditemukan.");
        }
    }

    $data = [];
    foreach ($rows as $i => $row) {
        $kosong = true;
        $item   = ['row' => $i + 2];

        foreach ($index as $field => $pos) {
            $item[$field] = trim((string) ($row[$pos] ?? ''));
            if ($item[$field] !== '') {
                $kosong = false;
            }
        }

        if (! $kosong) {
            $data[] = $item;
        }
    }

    return $data;
}

    // POST /api/siswas/import/preview -> Validasi berkas tanpa menyimpan
    public function importPreview(Request $request): JsonResponse
    {
        return $this->handleImport($request, true);
    }

    // POST /api/siswas/import -> Simpan siswa + kartu QR
    public function import(Request $request): JsonResponse
    {
        return $this->handleImport($request, false);
    }

    private function handleImport(Request $request, bool $preview): JsonResponse
    {
        abort_unless(
            $request->user()?->role === 'operator',
            403,
            'Hanya operator dapat mengimpor data siswa.'
        );

        $request->validate([
            'file' => ['required', 'file', 'max:5120'],
            'mode' => ['nullable', 'in:aktif,kelas-vii'],
        ]);

        $upload = $request->file('file');
        $extension = strtolower($upload->getClientOriginalExtension());

        if (! in_array($extension, ['xlsx', 'xls', 'csv'], true)) {
            return response()->json([
                'message' => 'Berkas harus berformat .xlsx, .xls, atau .csv.',
                'summary' => ['total' => 0, 'valid' => 0, 'invalid' => 0, 'imported' => 0],
                'data'    => [],
                'errors'  => [],
            ], 422);
        }

        $mode = $request->input('mode', 'aktif');

        try {
            $rows = $this->parseFile($upload);
        } catch (\InvalidArgumentException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'summary' => ['total' => 0, 'valid' => 0, 'invalid' => 0, 'imported' => 0],
                'data'    => [],
                'errors'  => [],
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Berkas tidak dapat dibaca. Pastikan berkas Excel/CSV tidak rusak dan tidak sedang dibuka di aplikasi lain.',
                'summary' => ['total' => 0, 'valid' => 0, 'invalid' => 0, 'imported' => 0],
                'data'    => [],
                'errors'  => [],
            ], 422);
        }

        if (count($rows) === 0) {
            return response()->json([
                'message' => 'Berkas tidak berisi data siswa.',
                'summary' => ['total' => 0, 'valid' => 0, 'invalid' => 0, 'imported' => 0],
                'data'    => [],
                'errors'  => [],
            ], 422);
        }

        $tahun = TahunAjaran::where('status', 'Aktif')->first();

        if (! $tahun) {
            return response()->json([
                'message' => 'Belum ada tahun ajaran aktif.',
                'summary' => ['total' => count($rows), 'valid' => 0, 'invalid' => 0, 'imported' => 0],
                'data'    => [],
                'errors'  => [],
            ], 422);
        }

        $kelasMap = Kelas::where('tahun_ajaran_id', $tahun->id)
            ->get()
            ->keyBy(fn ($k) => $this->normalizeKelas($k->nama_kelas));

        $valid       = [];
        $previewRows = [];
        $errors      = [];
        $seenNis     = [];
        $seenNisn    = [];

        foreach ($rows as $r) {
            $messages = [];

            $nis      = preg_replace('/\s+/', '', $r['nis'] ?? '');
            $nisn     = preg_replace('/\s+/', '', $r['nisn'] ?? '');
            $nama     = trim($r['nama'] ?? '');
            $namaWali = trim($r['nama_wali'] ?? '');

            $jk = strtoupper(trim($r['jenis_kelamin'] ?? ''));
            $jk = match ($jk) {
                'L', 'LAKI-LAKI', 'LAKI LAKI' => 'L',
                'P', 'PEREMPUAN'              => 'P',
                default                       => $jk,
            };

            $wa = preg_replace('/\D/', '', $r['whatsapp_wali'] ?? '');
            if (str_starts_with($wa, '62')) {
                $wa = '0' . substr($wa, 2);
            }

            $kelasNama = $this->normalizeKelas($r['kelas'] ?? '');
            if ($mode === 'kelas-vii' && in_array($kelasNama, ['A', 'B', 'C'], true)) {
                $kelasNama = 'VII ' . $kelasNama;
            }

            if ($nis === '') {
                $messages[] = 'NIS kosong.';
            } elseif (isset($seenNis[$nis]) || Siswa::where('nis', $nis)->exists()) {
                $messages[] = 'NIS sudah digunakan.';
            }

            if (! preg_match('/^\d{10}$/', $nisn)) {
                $messages[] = 'NISN harus 10 digit angka.';
            } elseif (isset($seenNisn[$nisn]) || Siswa::where('nisn', $nisn)->exists()) {
                $messages[] = 'NISN sudah digunakan.';
            }

            if ($nama === '') {
                $messages[] = 'Nama siswa kosong.';
            }

            if ($namaWali === '') {
                $messages[] = 'Nama wali kosong.';
            }

            if (! in_array($jk, ['L', 'P'], true)) {
                $messages[] = 'Jenis kelamin harus L atau P.';
            }

            if (! preg_match('/^0\d{9,14}$/', $wa)) {
                $messages[] = 'WhatsApp wali harus diawali 0 dan 10-15 digit.';
            }

            $kelas = $kelasMap[$kelasNama] ?? null;
            if (! $kelas) {
                $messages[] = "Kelas '{$r['kelas']}' tidak ditemukan pada tahun ajaran aktif.";
            }

            if ($messages) {
                $errors[] = [
                    'row'      => $r['row'],
                    'nama'     => $nama,
                    'nis'      => $nis,
                    'nisn'     => $nisn,
                    'kelas'    => $r['kelas'],
                    'messages' => $messages,
                ];
                continue;
            }

            $seenNis[$nis]   = true;
            $seenNisn[$nisn] = true;

            $valid[] = [
                'kelas_id'      => $kelas->id,
                'nis'           => $nis,
                'nisn'          => $nisn,
                'nama'          => $nama,
                'jenis_kelamin' => $jk,
                'nama_wali'     => $namaWali,
                'whatsapp_wali' => $wa,
                'status'        => 'Aktif',
            ];

            $previewRows[] = [
                'row'           => $r['row'],
                'nis'           => $nis,
                'nisn'          => $nisn,
                'nama'          => $nama,
                'jenis_kelamin' => $jk,
                'nama_wali'     => $namaWali,
                'whatsapp_wali' => $wa,
                'kelas'         => $kelas->nama_kelas,
            ];
        }

        $imported = 0;

        if (! $preview && $valid) {
            DB::transaction(function () use ($valid, &$imported) {
                foreach ($valid as $row) {
                    $siswa = Siswa::create($row);

                    KartuQr::create([
                        'siswa_id'         => $siswa->id,
                        'kode_qr'          => 'SMPN2-' . $siswa->nis . '-' . Str::upper(Str::random(4)),
                        'qr_token'         => (string) Str::uuid(),
                        'qr_active'        => true,
                        'token_expires_at' => null,
                        'tanggal_dibuat'   => now(),
                    ]);

                    $imported++;
                }
            });
        }

        return response()->json([
            'message' => $preview
                ? 'Pratinjau selesai.'
                : ($imported > 0
                    ? "{$imported} data siswa berhasil diimpor."
                    : 'Tidak ada data valid untuk diimpor.'),
            'summary' => [
                'total'    => count($rows),
                'valid'    => count($valid),
                'invalid'  => count($errors),
                'imported' => $imported,
            ],
            'data'   => $previewRows,
            'errors' => $errors,
        ]);
    }

    private function normalizeKelas(string $nama): string
    {
        return strtoupper(preg_replace('/\s+/', ' ', trim($nama)));
    }
}