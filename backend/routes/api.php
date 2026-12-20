<?php

use App\Http\Controllers\Api\AbsensiController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\GuruController;
use App\Http\Controllers\Api\KelasController;
use App\Http\Controllers\Api\QrController;
use App\Http\Controllers\Api\TahunAjaranController;
use App\Http\Controllers\Api\SiswaController;
use App\Http\Controllers\Api\RekapController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/change-password', [AuthController::class, 'changePassword']);
    Route::post('/logout', [AuthController::class, 'logout']);

    // Generate QR
    Route::get('/qr', [QrController::class, 'index']);
    Route::post('/qr/generate', [QrController::class, 'generate']);

    // Import Siswa
    Route::post('/siswas/import/preview', [SiswaController::class, 'importPreview']);
    Route::post('/siswas/import', [SiswaController::class, 'import']);

    // Master Data
    Route::apiResource('siswas', SiswaController::class);
    Route::apiResource('kelas', KelasController::class)->parameters(['kelas' => 'kelas']);
    Route::apiResource('gurus', GuruController::class);
    Route::apiResource('tahun-ajarans', TahunAjaranController::class);

    // Qr & Absensi
    Route::get('/siswas/{siswa}/qr', [QrController::class, 'show']);
    Route::get('/absensi/today', [AbsensiController::class, 'today']);
    Route::get('/absensi/rekap', [AbsensiController::class, 'rekap']);
    Route::get('/absensi/rekap/bulanan', [RekapController::class, 'bulanan']);
    Route::get('/absensi/rekap/kelas', [RekapController::class, 'perKelas']);
    Route::get('/absensi/rekap/semester', [RekapController::class, 'semester']);
    Route::post('/absensi/scan', [AbsensiController::class, 'scan']);
    Route::post('/absensi/manual', [AbsensiController::class, 'manual']);
    Route::patch('/absensi/{absensi}/koreksi', [AbsensiController::class, 'koreksi']);
});