<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Accounting periods with lock controls
        Schema::create('accounting_periods', function (Blueprint $table) {
            $table->id();
            $table->string('name'); // e.g., "May 2026", "Q2 2026"
            $table->date('start_date');
            $table->date('end_date');
            $table->enum('status', ['open', 'closed', 'locked'])->default('open');
            $table->foreignId('closed_by_id')->nullable()->constrained('users');
            $table->timestamp('closed_at')->nullable();
            $table->foreignId('locked_by_id')->nullable()->constrained('users');
            $table->timestamp('locked_at')->nullable();
            $table->timestamps();

            $table->index(['start_date', 'end_date']);
        });

        // Document approval workflow
        Schema::create('document_approvals', function (Blueprint $table) {
            $table->id();
            $table->string('document_type'); // journal_entry, credit_note, debit_note, adjustment
            $table->unsignedBigInteger('document_id');
            $table->foreignId('submitted_by_id')->constrained('users');
            $table->timestamp('submitted_at');
            $table->foreignId('approved_by_id')->nullable()->constrained('users');
            $table->timestamp('approved_at')->nullable();
            $table->foreignId('rejected_by_id')->nullable()->constrained('users');
            $table->timestamp('rejected_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->timestamps();

            $table->index(['document_type', 'document_id']);
            $table->index('status');
        });

        // Credit notes (for sales returns/adjustments)
        Schema::create('credit_notes', function (Blueprint $table) {
            $table->id();
            $table->string('credit_note_number')->unique();
            $table->foreignId('sale_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('location_id')->constrained()->cascadeOnDelete();
            $table->foreignId('issued_by_id')->constrained('users');
            $table->date('issue_date');
            $table->decimal('subtotal', 12, 2);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->enum('reason', ['return', 'discount', 'error_correction', 'other']);
            $table->text('notes')->nullable();
            $table->enum('status', ['draft', 'pending_approval', 'approved', 'rejected'])->default('draft');
            $table->timestamps();
        });

        Schema::create('credit_note_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('credit_note_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('description');
            $table->integer('quantity')->default(0);
            $table->decimal('unit_price', 12, 2);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->timestamps();
        });

        // Debit notes (for purchase returns/adjustments)
        Schema::create('debit_notes', function (Blueprint $table) {
            $table->id();
            $table->string('debit_note_number')->unique();
            $table->foreignId('purchase_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('supplier_id')->constrained()->cascadeOnDelete();
            $table->foreignId('location_id')->constrained()->cascadeOnDelete();
            $table->foreignId('issued_by_id')->constrained('users');
            $table->date('issue_date');
            $table->decimal('subtotal', 12, 2);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->enum('reason', ['return', 'quality_issue', 'error_correction', 'other']);
            $table->text('notes')->nullable();
            $table->enum('status', ['draft', 'pending_approval', 'approved', 'rejected'])->default('draft');
            $table->timestamps();
        });

        Schema::create('debit_note_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('debit_note_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('description');
            $table->integer('quantity')->default(0);
            $table->decimal('unit_cost', 12, 2);
            $table->decimal('total', 12, 2);
            $table->timestamps();
        });

        // Add approval columns to journal_entries
        Schema::table('journal_entries', function (Blueprint $table) {
            $table->enum('status', ['draft', 'pending_approval', 'posted', 'rejected'])->default('posted')->after('description');
            $table->foreignId('approved_by_id')->nullable()->after('created_by_id')->constrained('users');
            $table->timestamp('approved_at')->nullable()->after('approved_by_id');
        });

        // Add approval requirement flag to accounts
        Schema::table('accounts', function (Blueprint $table) {
            $table->boolean('requires_approval')->default(false)->after('is_active');
        });
    }

    public function down(): void
    {
        Schema::table('accounts', function (Blueprint $table) {
            $table->dropColumn('requires_approval');
        });

        Schema::table('journal_entries', function (Blueprint $table) {
            $table->dropForeign(['approved_by_id']);
            $table->dropColumn(['status', 'approved_by_id', 'approved_at']);
        });

        Schema::dropIfExists('debit_note_items');
        Schema::dropIfExists('debit_notes');
        Schema::dropIfExists('credit_note_items');
        Schema::dropIfExists('credit_notes');
        Schema::dropIfExists('document_approvals');
        Schema::dropIfExists('accounting_periods');
    }
};
