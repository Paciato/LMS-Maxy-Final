<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('event_certificate_templates', 'has_grading')
            && !Schema::hasColumn('event_certificate_templates', 'is_grading_enabled')) {
            Schema::table('event_certificate_templates', function (Blueprint $table) {
                $table->renameColumn('has_grading', 'is_grading_enabled');
            });
        } elseif (!Schema::hasColumn('event_certificate_templates', 'is_grading_enabled')) {
            Schema::table('event_certificate_templates', function (Blueprint $table) {
                $table->boolean('is_grading_enabled')->default(false);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('event_certificate_templates', 'is_grading_enabled')
            && !Schema::hasColumn('event_certificate_templates', 'has_grading')) {
            Schema::table('event_certificate_templates', function (Blueprint $table) {
                $table->renameColumn('is_grading_enabled', 'has_grading');
            });
        }
    }
};
