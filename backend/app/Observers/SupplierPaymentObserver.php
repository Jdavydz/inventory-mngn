<?php

namespace App\Observers;

use App\Models\SupplierPayment;
use App\Services\AccountingService;
use App\Services\PeriodLockService;
use Illuminate\Support\Facades\Auth;

class SupplierPaymentObserver
{
    protected AccountingService $accountingService;
    protected PeriodLockService $periodLockService;

    public function __construct(AccountingService $accountingService, PeriodLockService $periodLockService)
    {
        $this->accountingService = $accountingService;
        $this->periodLockService = $periodLockService;
    }

    /**
     * Handle the SupplierPayment "deleting" event.
     * Validate that the period is not locked before allowing deletion.
     */
    public function deleting(SupplierPayment $payment): void
    {
        // Use payment_date or created_at for period validation
        $paymentDate = $payment->payment_date ?? $payment->created_at;

        if ($this->periodLockService->isPeriodLocked($paymentDate)) {
            throw new \Exception("Cannot delete supplier payment: The accounting period for {$paymentDate->format('Y-m-d')} is locked.");
        }
    }

    /**
     * Handle the SupplierPayment "deleted" event.
     * Remove associated journal entries and refresh supplier balance.
     */
    public function deleted(SupplierPayment $payment): void
    {
        // Remove journal entries for this payment
        $this->accountingService->removeSourceEntry('supplier_payment', $payment->id);

        // Refresh supplier's ledger balance
        if ($payment->supplier_id) {
            $this->accountingService->refreshSupplierBalance($payment->supplier_id);
        }
    }

    /**
     * Handle the SupplierPayment "restored" event.
     * Recreate journal entries when payment is restored.
     */
    public function restored(SupplierPayment $payment): void
    {
        // Only repost if user is authenticated
        if (Auth::check()) {
            $this->accountingService->syncSupplierPayment($payment);

            // Refresh supplier's ledger balance
            if ($payment->supplier_id) {
                $this->accountingService->refreshSupplierBalance($payment->supplier_id);
            }
        }
    }
}
