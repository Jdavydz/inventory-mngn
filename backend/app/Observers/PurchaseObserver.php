<?php

namespace App\Observers;

use App\Models\Purchase;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class PurchaseObserver {
    public function __construct(
        protected AccountingService $accountingService,
        protected PeriodLockService $periodLockService
    ) {
    }

    /**
    * Handle the Purchase 'deleting' event - validation before deletion.
    */

    public function deleting( Purchase $purchase ): void {
        // Validate period lock if the purchase has a date
        $transactionDate = $purchase->received_date
        ? $purchase->received_date->format( 'Y-m-d' )
        : $purchase->created_at->format( 'Y-m-d' );
        $this->periodLockService->validatePostingDate( $transactionDate );
    }

    /**
    * Handle the Purchase 'deleted' event - reverse journal entries.
    */

    public function deleted( Purchase $purchase ): void {
        // Remove journal entries for this purchase
        $this->accountingService->removeSourceEntry( 'purchase', $purchase->id );

        // Refresh supplier balance if purchase had a supplier
        if ( $purchase->supplier_id ) {
            $this->accountingService->refreshSupplierBalance( ( int ) $purchase->supplier_id );
        }
    }

    /**
    * Handle the Purchase 'restored' event - repost journal entries.
    */

    public function restored( Purchase $purchase ): void {
        // Repost journal entries if purchase was received
        if ( $purchase->status === 'received' && Auth::user() ) {
            $this->accountingService->syncPurchase( $purchase, Auth::user() );
        }
    }
}
