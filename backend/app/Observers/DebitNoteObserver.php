<?php

namespace App\Observers;

use App\Models\DebitNote;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class DebitNoteObserver {
    protected AccountingService $accountingService;
    protected PeriodLockService $periodLockService;

    public function __construct( AccountingService $accountingService, PeriodLockService $periodLockService ) {
        $this->accountingService = $accountingService;
        $this->periodLockService = $periodLockService;
    }

    /**
    * Handle the DebitNote 'deleting' event.
    * Validate that the period is not locked before allowing deletion.
    */

    public function deleting( DebitNote $debitNote ): void {
        // Use issue_date or created_at for period validation
        $issueDate = $debitNote->issue_date ?? $debitNote->created_at;

        if ( $this->periodLockService->isPeriodLocked( $issueDate ) ) {
            throw new \Exception( "Cannot delete debit note: The accounting period for {$issueDate->format('Y-m-d')} is locked." );
        }
    }

    /**
    * Handle the DebitNote 'deleted' event.
    * Remove associated journal entries and refresh supplier balance.
    */

    public function deleted( DebitNote $debitNote ): void {
        // Only remove journal entries if the debit note was approved ( posted to accounting )
        if ( $debitNote->status === 'approved' ) {
            $this->accountingService->removeSourceEntry( 'debit_note', $debitNote->id );

            // Refresh supplier's ledger balance
            if ($debitNote->supplier_id) {
                $this->accountingService->refreshSupplierBalance($debitNote->supplier_id);
            }
        }
    }

    /**
     * Handle the DebitNote "restored" event.
     * Recreate journal entries when debit note is restored.
     */
    public function restored(DebitNote $debitNote): void
    {
        // Only repost if debit note was approved and user is authenticated
        if ($debitNote->status === 'approved' && Auth::check()) {
            $this->accountingService->syncDebitNote($debitNote);

            // Refresh supplier's ledger balance
            if ( $debitNote->supplier_id ) {
                $this->accountingService->refreshSupplierBalance( $debitNote->supplier_id );
            }
        }
    }
}
