<?php

namespace App\Observers;

use App\Models\Sale;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class SaleObserver {
    public function __construct(
        protected AccountingService $accountingService,
        protected PeriodLockService $periodLockService
    ) {
    }

    /**
    * Handle the Sale 'deleting' event - validation before deletion.
    */

    public function deleting( Sale $sale ): void {
        // Validate period lock if the sale has a date ( use created_at as transaction date )
        $transactionDate = $sale->created_at->format( 'Y-m-d' );
        $this->periodLockService->validatePostingDate( $transactionDate );
    }

    /**
    * Handle the Sale 'deleted' event - reverse journal entries.
    */

    public function deleted( Sale $sale ): void {
        // Remove journal entries for this sale
        $this->accountingService->removeSourceEntry( 'sale', $sale->id );

        // Refresh customer balance if sale had a customer
        if ( $sale->customer_id ) {
            $this->accountingService->refreshCustomerBalance( ( int ) $sale->customer_id );
        }
    }

    /**
    * Handle the Sale 'restored' event - repost journal entries.
    */

    public function restored( Sale $sale ): void {
        // Repost journal entries if sale was completed
        if ( $sale->status === 'completed' && Auth::user() ) {
            $this->accountingService->syncSale( $sale, Auth::user() );
        }
    }
}
