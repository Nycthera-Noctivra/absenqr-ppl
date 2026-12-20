<?php

namespace App\Console\Commands;

use App\Models\Absensi;
use App\Models\Siswa;
use App\Models\TahunAjaran;
use App\Services\WhatsappService;
use Illuminate\Console\Command;

class AbsensiTandaiAlpa extends Command
{
    protected $signature = 'absensi:tandai-alpa {--force : Abaikan pengecekan hari libur dan jam batas (untuk tes)}';
    protected $description = 'Tandai siswa yang belum absen sebagai Alpa dan kirim WA ke wali';

    public function handle(WhatsappService $wa): int
    {
        $force = $this->option('force');

        if (! $force && now()->isWeekend()) {
            $this->info('Hari ini akhir pekan, dilewati.');
            return self::SUCCESS;
        }

        if (! $force && now()->format('H:i') < config('absensi.jam_batas')) {
            $this->warn('Belum melewati jam batas absen (' . config('absensi.jam_batas') . '), dibatalkan.');
            return self::SUCCESS;
        }

        $ta = TahunAjaran::where('status', 'Aktif')->first();
        if (! $ta) {
            $this->error('Tidak ada tahun ajaran aktif.');
            return self::FAILURE;
        }

        $hari = now()->toDateString();
        $jumlah = 0;

        Siswa::where('status', 'Aktif')
            ->whereDoesntHave('absensis', fn ($q) => $q->whereDate('tanggal', $hari))
            ->each(function ($siswa) use ($hari, $ta, $wa, &$jumlah) {
                $absensi = Absensi::create([
                    'siswa_id'        => $siswa->id,
                    'tahun_ajaran_id' => $ta->id,
                    'tanggal'         => $hari,
                    'status'          => 'Alpa',
                    'jam_masuk'       => null,
                    'metode'          => 'Manual',
                    'keterangan'      => 'Otomatis: tidak melakukan scan sampai jam batas',
                ]);

                $wa->kirimAbsensi($absensi);
                $jumlah++;

                usleep(1_500_000); // jeda 1,5 detik antar pesan agar tidak dianggap spam
            });

        $this->info("Selesai. {$jumlah} siswa ditandai Alpa dan diberi notifikasi.");
        return self::SUCCESS;
    }
}