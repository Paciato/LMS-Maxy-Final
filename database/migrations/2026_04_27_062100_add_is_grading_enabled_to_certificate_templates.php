<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('certificate_templates', 'is_grading_enabled')) {
            Schema::table('certificate_templates', function (Blueprint $table) {
                $table->boolean('is_grading_enabled')->default(false);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('certificate_templates', 'is_grading_enabled')) {
            Schema::table('certificate_templates', function (Blueprint $table) {
                $table->dropColumn('is_grading_enabled');
            });
        }
    }
};
