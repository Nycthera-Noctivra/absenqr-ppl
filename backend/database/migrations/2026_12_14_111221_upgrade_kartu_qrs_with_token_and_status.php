<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
   public function up(): void
{
    Schema::table('kartu_qrs', function (Blueprint $table) {
        $table->uuid('qr_token')->unique()->nullable()->after('kode_qr');
        $table->boolean('qr_active')->default(true)->after('qr_token');
        $table->timestamp('token_expires_at')->nullable()->after('qr_active');
    });
}

public function down(): void
{
    Schema::table('kartu_qrs', function (Blueprint $table) {
        $table->dropColumn(['qr_token', 'qr_active', 'token_expires_at']);
    });
}
};
