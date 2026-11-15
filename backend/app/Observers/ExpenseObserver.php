<?php

namespace App\Observers;

use App\Models\Expense;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class ExpenseObserver {
    public function __construct(
        protected AccountingService $accountingService,
        protected PeriodLockService $periodLockService
    ) {
    }

    /**
    * Handle the Expense 'deleting' event - validation before deletion.
    */

    public function deleting( Expense $expense ): void {
        // Validate period lock
        $transactionDate = $expense->expense_date
        ?? $expense->created_at->format( 'Y-m-d' );
        $this->periodLockService->validatePostingDate( $transactionDate );
    }

    /**
    * Handle the Expense 'deleted' event - reverse journal entries.
    */

    public function deleted( Expense $expense ): void {
        // Remove journal entries for this expense
        $this->accountingService->removeSourceEntry( 'expense', $expense->id );
    }

    /**
    * Handle the Expense 'restored' event - repost journal entries.
    */

    public function restored( Expense $expense ): void {
        // Repost journal entries if restored
        if ( Auth::user() ) {
            $this->accountingService->syncExpense( $expense, Auth::user() );
        }
    }
}
