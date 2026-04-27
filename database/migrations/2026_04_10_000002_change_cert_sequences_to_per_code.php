<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('global_cert_sequences');

        Schema::create('global_cert_sequences', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->unsignedBigInteger('current_value')->default(1);
        });

        // Seed counters from existing cert numbers in the database
        // Cert numbers are in format: {nomor}/{kode}/{bulan}/{tahun}
        // Extract the code part (index 1) and find the max nomor per code
        $participants = DB::table('event_participants')
            ->whereNotNull('certificate_number')
            ->pluck('certificate_number');

        $maxPerCode = [];
        foreach ($participants as $certNum) {
            $parts = explode('/', $certNum);
            // New format has at least 4 parts: nomor, code, bulan, tahun
            if (count($parts) >= 4) {
                $nomor = (int) $parts[0];
                $code  = $parts[1];
                if ($nomor > 0) {
                    $maxPerCode[$code] = max($maxPerCode[$code] ?? 0, $nomor);
                }
            }
        }

        foreach ($maxPerCode as $code => $maxNomor) {
            DB::table('global_cert_sequences')->insert([
                'code'          => $code,
                'current_value' => $maxNomor + 1,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('global_cert_sequences');

        Schema::create('global_cert_sequences', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('current_value')->default(1);
        });

        DB::table('global_cert_sequences')->insert(['current_value' => 1]);
    }
};
