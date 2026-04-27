<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::drop('event_participant_grading_scores');

        Schema::create('event_participant_grading_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_certificate_participant_id')
                  ->constrained('event_participants')
                  ->cascadeOnDelete();
            $table->foreignId('event_grading_item_id')
                  ->constrained('event_grading_items')
                  ->cascadeOnDelete();
            $table->string('score', 100)->nullable();
            $table->string('score_description', 255)->nullable();
            $table->timestamps();

            $table->unique(['event_certificate_participant_id', 'event_grading_item_id'], 'participant_grading_unique');
        });
    }

    public function down(): void
    {
        Schema::drop('event_participant_grading_scores');
    }
};
