<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('expenses', function (Blueprint $table) {
            $table->id();
            $table->string('category'); // salaries|logistics|utilities|rent|maintenance|marketing|miscellaneous
            $table->decimal('amount', 12, 2);
            $table->string('description');
            $table->foreignId('location_id')->constrained();
            $table->date('date');
            $table->foreignId('approved_by_id')->nullable()->constrained('users');
            $table->string('receipt')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
    }
};
