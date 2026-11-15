<?php

namespace App\Observers;

use App\Models\StockTransfer;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class StockTransferObserver {
    protected AccountingService $accountingService;
    protected PeriodLockService $periodLockService;

    public function __construct( AccountingService $accountingService, PeriodLockService $periodLockService ) {
        $this->accountingService = $accountingService;
        $this->periodLockService = $periodLockService;
    }

    /**
    * Handle the StockTransfer 'deleting' event.
    * Validate that the period is not locked before allowing deletion.
    */

    public function deleting( StockTransfer $transfer ): void {
        // Use requested_at or created_at for period validation
        $transferDate = $transfer->requested_at ?? $transfer->created_at;

        if ( $this->periodLockService->isPeriodLocked( $transferDate ) ) {
            throw new \Exception( "Cannot delete transfer: The accounting period for {$transferDate->format('Y-m-d')} is locked." );
        }
    }

    /**
    * Handle the StockTransfer 'deleted' event.
    * Remove associated journal entries when transfer is soft deleted.
    */

    public function deleted( StockTransfer $transfer ): void {
        // Remove journal entries for this transfer
        $this->accountingService->removeSourceEntry( 'stock_transfer', $transfer->id );
    }

    /**
    * Handle the StockTransfer 'restored' event.
    * Recreate journal entries when transfer is restored.
    */

    public function restored( StockTransfer $transfer ): void {
        // Only repost if transfer was completed and user is authenticated
        if ( $transfer->status === 'completed' && Auth::check() ) {
            $this->accountingService->syncStockTransfer( $transfer );
        }
    }
}
