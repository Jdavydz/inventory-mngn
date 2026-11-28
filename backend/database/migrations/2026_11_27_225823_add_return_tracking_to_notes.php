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
        Schema::table('credit_notes', function (Blueprint $table) {
            $table->boolean('restock')->default(false);
            $table->string('refund_method')->default('store_credit');
        });

        Schema::table('credit_note_items', function (Blueprint $table) {
            $table->foreignId('sale_item_id')->nullable()->after('product_id')->constrained('sale_items')->nullOnDelete();
        });

        Schema::table('debit_note_items', function (Blueprint $table) {
            $table->foreignId('purchase_item_id')->nullable()->after('product_id')->constrained('purchase_items')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('debit_note_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('purchase_item_id');
        });
        Schema::table('credit_note_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('sale_item_id');
        });
        Schema::table('credit_notes', function (Blueprint $table) {
            $table->dropColumn(['restock', 'refund_method']);
        });
    }
};
