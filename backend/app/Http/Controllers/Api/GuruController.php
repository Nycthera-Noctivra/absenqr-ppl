<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Guru;
use App\Models\Kelas;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class GuruController extends Controller
{
    /**
     * Satu guru hanya menjadi wali untuk satu kelas.
     * Menetapkan kelas baru otomatis melepas penugasan wali sebelumnya.
     */
    private function syncWaliKelas(Guru $guru, mixed $kelasId): void
    {
        Kelas::where('wali_kelas_id', $guru->id)->update(['wali_kelas_id' => null]);

        if ($kelasId) {
            Kelas::whereKey($kelasId)->update(['wali_kelas_id' => $guru->id]);
        }
    }

    public function index(): JsonResponse
    {
        $data = Guru::with(['user', 'kelasWali', 'kelasDiampu'])->get();

        return response()->json(['data' => $data]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'unique:users,email'],
            'username' => ['nullable', 'string', 'unique:users,username'],
            'password' => ['required', 'string', 'min:8'],
            'no_whatsapp' => ['required', 'string', 'max:20'],
            'jenis_kelamin' => ['required', 'in:L,P'],
            'nip' => ['nullable', 'string', 'max:30', 'unique:gurus,nip'],
            'kelas_diampu' => ['nullable', 'array'],
            'kelas_diampu.*' => ['exists:kelas,id'],
            'wali_kelas_id' => ['nullable', 'exists:kelas,id'],
        ]);

        $guru = DB::transaction(function () use ($validated) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'username' => $validated['username'] ?? explode('@', $validated['email'])[0],
                'password' => Hash::make($validated['password']),
                'role' => 'guru',
                'no_whatsapp' => $validated['no_whatsapp'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'status' => 'Aktif',
            ]);

            $guru = Guru::create([
                'user_id' => $user->id,
                'nip' => $validated['nip'] ?? null,
            ]);

            if (!empty($validated['kelas_diampu'])) {
                $guru->kelasDiampu()->sync($validated['kelas_diampu']);
            }

            if (!empty($validated['wali_kelas_id'])) {
                $this->syncWaliKelas($guru, $validated['wali_kelas_id']);
            }

            return $guru;
        });

        return response()->json([
            'message' => 'Data guru berhasil ditambahkan.',
            'data' => $guru->load(['user', 'kelasWali', 'kelasDiampu']),
        ], 201);
    }

    public function show(Guru $guru): JsonResponse
    {
        return response()->json([
            'data' => $guru->load(['user', 'kelasWali', 'kelasDiampu']),
        ]);
    }

    public function update(Request $request, Guru $guru): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'email', 'unique:users,email,' . $guru->user_id],
            'no_whatsapp' => ['sometimes', 'string', 'max:20'],
            'jenis_kelamin' => ['sometimes', 'in:L,P'],
            'status' => ['sometimes', 'in:Aktif,Nonaktif'],
            'nip' => ['nullable', 'string', 'max:30', 'unique:gurus,nip,' . $guru->id],
            'kelas_diampu' => ['nullable', 'array'],
            'kelas_diampu.*' => ['exists:kelas,id'],
            'wali_kelas_id' => ['nullable', 'exists:kelas,id'],
            // Reset password oleh operator (opsional). Kosongkan jika tidak diubah.
            'password' => ['nullable', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        $passwordBaru = $validated['password'] ?? null;

        if ($passwordBaru !== null) {
            abort_unless(
                $request->user()?->role === 'operator',
                403,
                'Hanya operator dapat mengubah password guru.'
            );
        }

        DB::transaction(function () use ($validated, $guru, $passwordBaru) {
            if ($passwordBaru !== null) {
                $guru->user->update(['password' => Hash::make($passwordBaru)]);
                // Keluarkan guru dari semua sesi lama agar password lama tidak lagi berlaku.
                $guru->user->tokens()->delete();
            }

            $guru->user->update(array_filter([
                'name' => $validated['name'] ?? null,
                'email' => $validated['email'] ?? null,
                'no_whatsapp' => $validated['no_whatsapp'] ?? null,
                'jenis_kelamin' => $validated['jenis_kelamin'] ?? null,
                'status' => $validated['status'] ?? null,
            ], fn($v) => $v !== null));

            if (array_key_exists('nip', $validated)) {
                $guru->update(['nip' => $validated['nip']]);
            }

            if (array_key_exists('kelas_diampu', $validated)) {
                $guru->kelasDiampu()->sync($validated['kelas_diampu'] ?? []);
            }

            if (array_key_exists('wali_kelas_id', $validated)) {
                $this->syncWaliKelas($guru, $validated['wali_kelas_id']);
            }
        });

        return response()->json([
            'message' => 'Data guru berhasil diperbarui.',
            'data' => $guru->load(['user', 'kelasWali', 'kelasDiampu']),
        ]);
    }

    public function destroy(Guru $guru): JsonResponse
    {
        $guru->user()->delete(); // otomatis menghapus baris guru karena cascadeOnDelete

        return response()->json(['message' => 'Data guru berhasil dihapus.']);
    }
}