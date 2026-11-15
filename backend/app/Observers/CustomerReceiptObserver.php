<?php

namespace App\Observers;

use App\Models\CustomerReceipt;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class CustomerReceiptObserver
{
    protected AccountingService $accountingService;
    protected PeriodLockService $periodLockService;

    public function __construct(AccountingService $accountingService, PeriodLockService $periodLockService)
    {
        $this->accountingService = $accountingService;
        $this->periodLockService = $periodLockService;
    }

    /**
     * Handle the CustomerReceipt "deleting" event.
     * Validate that the period is not locked before allowing deletion.
     */
    public function deleting(CustomerReceipt $receipt): void
    {
        // Use receipt_date or created_at for period validation
        $receiptDate = $receipt->receipt_date ?? $receipt->created_at;

        if ($this->periodLockService->isPeriodLocked($receiptDate)) {
            throw new \Exception("Cannot delete customer receipt: The accounting period for {$receiptDate->format('Y-m-d')} is locked.");
        }
    }

    /**
     * Handle the CustomerReceipt "deleted" event.
     * Remove associated journal entries and refresh customer balance.
     */
    public function deleted(CustomerReceipt $receipt): void
    {
        // Remove journal entries for this receipt
        $this->accountingService->removeSourceEntry('customer_receipt', $receipt->id);

        // Refresh customer's ledger balance
        if ($receipt->customer_id) {
            $this->accountingService->refreshCustomerBalance($receipt->customer_id);
        }
    }

    /**
     * Handle the CustomerReceipt "restored" event.
     * Recreate journal entries when receipt is restored.
     */
    public function restored(CustomerReceipt $receipt): void
    {
        // Only repost if user is authenticated
        if (Auth::check()) {
            $this->accountingService->syncCustomerReceipt($receipt);

            // Refresh customer's ledger balance
            if ($receipt->customer_id) {
                $this->accountingService->refreshCustomerBalance($receipt->customer_id);
            }
        }
    }
}
