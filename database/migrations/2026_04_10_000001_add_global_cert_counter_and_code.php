<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('global_cert_sequences', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('current_value')->default(1);
        });

        DB::table('global_cert_sequences')->insert(['current_value' => 1]);

        Schema::table('event_certificate_templates', function (Blueprint $table) {
            $table->string('cert_number_code')->default('BT')->after('cert_number_prefix');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('global_cert_sequences');
        Schema::table('event_certificate_templates', function (Blueprint $table) {
            $table->dropColumn('cert_number_code');
        });
    }
};
