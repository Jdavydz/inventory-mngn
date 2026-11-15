<?php

namespace App\Observers;

use App\Models\CreditNote;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class CreditNoteObserver {
    protected AccountingService $accountingService;
    protected PeriodLockService $periodLockService;

    public function __construct( AccountingService $accountingService, PeriodLockService $periodLockService ) {
        $this->accountingService = $accountingService;
        $this->periodLockService = $periodLockService;
    }

    /**
    * Handle the CreditNote 'deleting' event.
    * Validate that the period is not locked before allowing deletion.
    */

    public function deleting( CreditNote $creditNote ): void {
        // Use issue_date or created_at for period validation
        $issueDate = $creditNote->issue_date ?? $creditNote->created_at;

        if ( $this->periodLockService->isPeriodLocked( $issueDate ) ) {
            throw new \Exception( "Cannot delete credit note: The accounting period for {$issueDate->format('Y-m-d')} is locked." );
        }
    }

    /**
    * Handle the CreditNote 'deleted' event.
    * Remove associated journal entries and refresh customer balance.
    */

    public function deleted( CreditNote $creditNote ): void {
        // Only remove journal entries if the credit note was approved ( posted to accounting )
        if ( $creditNote->status === 'approved' ) {
            $this->accountingService->removeSourceEntry( 'credit_note', $creditNote->id );

            // Refresh customer's ledger balance
            if ($creditNote->customer_id) {
                $this->accountingService->refreshCustomerBalance($creditNote->customer_id);
            }
        }
    }

    /**
     * Handle the CreditNote "restored" event.
     * Recreate journal entries when credit note is restored.
     */
    public function restored(CreditNote $creditNote): void
    {
        // Only repost if credit note was approved and user is authenticated
        if ($creditNote->status === 'approved' && Auth::check()) {
            $this->accountingService->syncCreditNote($creditNote);

            // Refresh customer's ledger balance
            if ( $creditNote->customer_id ) {
                $this->accountingService->refreshCustomerBalance( $creditNote->customer_id );
            }
        }
    }
}
