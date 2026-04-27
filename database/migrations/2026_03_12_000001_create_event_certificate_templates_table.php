<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_certificate_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('event_name')->nullable();
            $table->string('organization')->nullable();
            $table->string('orientation')->default('landscape');
            $table->string('background_color')->default('#FFFFFF');
            $table->string('background_url')->nullable();
            $table->string('logo_url')->nullable();
            $table->json('elements')->nullable();
            $table->string('cert_number_prefix')->default('CERT');
            $table->integer('cert_number_sequence')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_certificate_templates');
    }
};
