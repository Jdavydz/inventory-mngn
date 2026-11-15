<?php

namespace App\Providers;

use App\Models\Sale;
use App\Models\Purchase;
use App\Models\Expense;
use App\Models\StockTransfer;
use App\Models\CustomerReceipt;
use App\Models\SupplierPayment;
use App\Models\CreditNote;
use App\Models\DebitNote;
use App\Observers\SaleObserver;
use App\Observers\PurchaseObserver;
use App\Observers\ExpenseObserver;
use App\Observers\StockTransferObserver;
use App\Observers\CustomerReceiptObserver;
use App\Observers\SupplierPaymentObserver;
use App\Observers\CreditNoteObserver;
use App\Observers\DebitNoteObserver;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        $frontendUrl = config( 'app.frontend_url', 'http://localhost:5173' );

        ResetPassword::createUrlUsing( function ( $user, string $token ) use ( $frontendUrl ) {
            return $frontendUrl . '/reset-password?token=' . $token . '&email=' . urlencode( $user->email );
        } );

        // Register model observers for automatic journal reversal on delete
        Sale::observe(SaleObserver::class);
        Purchase::observe(PurchaseObserver::class);
        Expense::observe(ExpenseObserver::class);
        StockTransfer::observe(StockTransferObserver::class);
        CustomerReceipt::observe(CustomerReceiptObserver::class);
        SupplierPayment::observe(SupplierPaymentObserver::class);
        CreditNote::observe(CreditNoteObserver::class);
        DebitNote::observe(DebitNoteObserver::class);
    }
}
