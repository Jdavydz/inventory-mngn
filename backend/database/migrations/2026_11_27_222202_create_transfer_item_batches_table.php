<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('transfer_item_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transfer_item_id')->constrained()->cascadeOnDelete();
            $table->foreignId('source_stock_item_id')->constrained('stock_items');
            $table->integer('quantity');
            $table->timestamps();
            $table->unique(['transfer_item_id', 'source_stock_item_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('transfer_item_batches');
    }
};
