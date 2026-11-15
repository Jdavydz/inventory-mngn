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
        // Add soft delete columns to transactional tables for audit trail
        $tables = [
            'sales',
            'sale_items',
            'purchases',
            'purchase_items',
            'expenses',
            'cash_transactions',
            'customer_receipts',
            'supplier_payments',
            'stock_transfers',
            'transfer_items',
            'credit_notes',
            'credit_note_items',
            'debit_notes',
            'debit_note_items',
            'journal_entries',
            'journal_entry_lines',
        ];

        foreach ($tables as $tableName) {
            Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                // Only add if columns don't exist
                if (!Schema::hasColumn($tableName, 'deleted_at')) {
                    $table->softDeletes(); // Adds deleted_at timestamp
                }
                if (!Schema::hasColumn($tableName, 'deleted_by_id')) {
                    $table->foreignId('deleted_by_id')->nullable()->constrained('users')->onDelete('set null');
                }
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $tables = [
            'sales',
            'sale_items',
            'purchases',
            'purchase_items',
            'expenses',
            'cash_transactions',
            'customer_receipts',
            'supplier_payments',
            'stock_transfers',
            'transfer_items',
            'credit_notes',
            'credit_note_items',
            'debit_notes',
            'debit_note_items',
            'journal_entries',
            'journal_entry_lines',
        ];

        foreach ($tables as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->dropForeign(['deleted_by_id']);
                $table->dropColumn(['deleted_at', 'deleted_by_id']);
            });
        }
    }
};
