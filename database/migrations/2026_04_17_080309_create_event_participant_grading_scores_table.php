<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_participant_grading_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_certificate_participant_id')
                  ->constrained('event_certificate_participants')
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
        Schema::dropIfExists('event_participant_grading_scores');
    }
};
