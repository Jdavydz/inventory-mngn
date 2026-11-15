<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cash_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('type'); // sale|purchase|expense|salary|logistics|deposit|withdrawal|miscellaneous
            $table->decimal('amount', 12, 2);
            $table->string('description');
            $table->foreignId('location_id')->constrained();
            $table->foreignId('processed_by_id')->constrained('users');
            $table->string('reference')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cash_transactions');
    }
};
