<?php

namespace App\Services;

use App\Models\Absensi;
use App\Models\NotifikasiWhatsapp;
use App\Models\PengaturanWhatsapp;
use Illuminate\Support\Facades\Http;

class WhatsappService
{
    public function kirimAbsensi(Absensi $absensi): void
    {
        $setting = PengaturanWhatsapp::first();
        if (! $setting || ! $setting->otomatis || ! $setting->kirim_wali_murid) return;
        if (! in_array($absensi->status, $setting->status_dikirim ?? [], true)) return;

        $absensi->loadMissing('siswa.kelas');
        $siswa = $absensi->siswa;
        if (! $siswa || ! $siswa->whatsapp_wali) return;

        $nomor = $this->normalisasi($siswa->whatsapp_wali);

        $data = [
            '{nama_siswa}' => $siswa->nama,
            '{nama_wali}'  => $siswa->nama_wali,
            '{kelas}'      => $siswa->kelas?->nama_kelas ?? '-',
            '{tanggal}'    => $absensi->tanggal->locale('id')->translatedFormat('l, d F Y'),
            '{status}'     => $absensi->status,
            '{jam_masuk}'  => $absensi->jam_masuk ?? '-',
            '{batas}'      => config('absensi.jam_batas', '09:00'),
            '{sekolah}'    => $setting->nama_pengirim,
        ];

        if ($absensi->status === 'Alpa') {
            $pesan = strtr(
                "Yth. Bapak/Ibu orang tua {nama_siswa},\n\n"
                . "Kami informasikan bahwa {nama_siswa} (kelas {kelas}) belum tercatat hadir pada {tanggal} "
                . "hingga pukul {batas} dan tidak melakukan scan absensi.\n"
                . "Mohon konfirmasi keterangan ketidakhadiran kepada wali kelas.\n\n"
                . "Terima kasih.\n{sekolah}",
                $data
            );
        } else {
            $pesan = strtr($setting->template_pesan, $data);
        }

        $log = NotifikasiWhatsapp::create([
            'absensi_id'   => $absensi->id,
            'pesan'        => $pesan,
            'nomor_tujuan' => $nomor,
            'status_kirim' => 'Menunggu',
        ]);

        try {
            $res = Http::withHeaders(['Authorization' => config('services.fonnte.token')])
                ->asForm()
                ->timeout(15)
                ->post(config('services.fonnte.url'), [
                    'target'      => $nomor,
                    'message'     => $pesan,
                    'countryCode' => '62',
                ]);

            $ok = $res->successful() && $res->json('status') === true;

            $log->update([
                'status_kirim' => $ok ? 'Terkirim' : 'Gagal',
                'keterangan'   => $ok ? null : mb_substr((string) ($res->json('reason') ?? $res->body()), 0, 250),
                'waktu_kirim'  => $ok ? now() : null,
            ]);
        } catch (\Throwable $e) {
            $log->update([
                'status_kirim' => 'Gagal',
                'keterangan'   => mb_substr($e->getMessage(), 0, 250),
            ]);
        }
    }

    private function normalisasi(string $no): string
    {
        $no = preg_replace('/\D/', '', $no);
        if (str_starts_with($no, '0'))  return '62' . substr($no, 1);
        if (str_starts_with($no, '62')) return $no;
        return '62' . $no;
    }
}