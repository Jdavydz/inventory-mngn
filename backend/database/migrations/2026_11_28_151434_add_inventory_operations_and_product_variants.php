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
        Schema::create('product_variants', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('sku')->unique();
            $table->string('barcode')->nullable()->unique();
            $table->json('attributes')->nullable();
            $table->decimal('cost_price', 12, 2)->default(0);
            $table->decimal('selling_price', 12, 2)->default(0);
            $table->decimal('reorder_level', 12, 2)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('stock_items', function (Blueprint $table): void {
            $table->foreignId('product_variant_id')->nullable()->after('product_id')->constrained('product_variants')->cascadeOnDelete();
            $table->string('serial_number')->nullable()->after('batch_number');
            $table->index(['location_id', 'product_variant_id']);
        });

        Schema::table('sale_items', function (Blueprint $table): void {
            $table->foreignId('product_variant_id')->nullable()->after('product_id')->constrained('product_variants')->nullOnDelete();
        });

        Schema::table('purchase_items', function (Blueprint $table): void {
            $table->foreignId('product_variant_id')->nullable()->after('product_id')->constrained('product_variants')->nullOnDelete();
        });

        Schema::create('stock_counts', function (Blueprint $table): void {
            $table->id();
            $table->string('reference')->unique();
            $table->foreignId('location_id')->constrained()->cascadeOnDelete();
            $table->foreignId('created_by_id')->constrained('users');
            $table->foreignId('completed_by_id')->nullable()->constrained('users');
            $table->string('status')->default('in_progress');
            $table->text('notes')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('stock_count_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('stock_count_id')->constrained()->cascadeOnDelete();
            $table->foreignId('stock_item_id')->constrained()->cascadeOnDelete();
            $table->integer('expected_quantity');
            $table->integer('counted_quantity')->nullable();
            $table->foreignId('counted_by_id')->nullable()->constrained('users');
            $table->text('note')->nullable();
            $table->timestamps();
            $table->unique(['stock_count_id', 'stock_item_id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('stock_count_items');
        Schema::dropIfExists('stock_counts');
        Schema::table('purchase_items', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('product_variant_id');
        });
        Schema::table('sale_items', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('product_variant_id');
        });
        Schema::table('stock_items', function (Blueprint $table): void {
            $table->dropIndex(['location_id', 'product_variant_id']);
            $table->dropConstrainedForeignId('product_variant_id');
            $table->dropColumn('serial_number');
        });
        Schema::dropIfExists('product_variants');
    }
};
