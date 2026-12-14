<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KartuQr extends Model
{
    protected $fillable = [
    'siswa_id',
    'kode_qr',
    'qr_token',
    'qr_active',
    'token_expires_at',
    'tanggal_dibuat',
];

protected function casts(): array
{
    return [
        'qr_active'        => 'boolean',
        'token_expires_at' => 'datetime',
        'tanggal_dibuat'   => 'datetime',
    ];
}

    public function siswa(): BelongsTo
    {
        return $this->belongsTo(Siswa::class);
    }
}
