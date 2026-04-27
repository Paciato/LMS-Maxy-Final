<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_grading_items', function (Blueprint $table) {
            if (Schema::hasColumn('event_grading_items', 'score')) {
                $table->dropColumn('score');
            }
            if (Schema::hasColumn('event_grading_items', 'score_description')) {
                $table->dropColumn('score_description');
            }
        });
    }

    public function down(): void
    {
        Schema::table('event_grading_items', function (Blueprint $table) {
            if (!Schema::hasColumn('event_grading_items', 'score')) {
                $table->string('score')->nullable();
            }
            if (!Schema::hasColumn('event_grading_items', 'score_description')) {
                $table->string('score_description')->nullable();
            }
        });
    }
};
