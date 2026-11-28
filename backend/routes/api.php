<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\AccountingPeriodController;
use App\Http\Controllers\Api\AccountingReportController;
use App\Http\Controllers\Api\AccountingSettlementController;
use App\Http\Controllers\Api\ApprovalController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CashController;
use App\Http\Controllers\Api\CreditNoteController;
use App\Http\Controllers\Api\CustomerController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DebitNoteController;
use App\Http\Controllers\Api\ExpenseController;
use App\Http\Controllers\Api\InventoryOperationsController;
use App\Http\Controllers\Api\InvitationController;
use App\Http\Controllers\Api\JournalEntryController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\PosReturnController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\PurchaseController;
use App\Http\Controllers\Api\SaleController;
use App\Http\Controllers\Api\ServiceOrderController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\StockController;
use App\Http\Controllers\Api\SupplierController;
use App\Http\Controllers\Api\TransferController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

// Public auth routes
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/google', [AuthController::class, 'google'])->middleware('throttle:10,1');
Route::post('/auth/verify-email', [AuthController::class, 'verifyEmail']);
Route::post('/auth/resend-verification', [AuthController::class, 'resendVerification']);
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);

// Public invitation routes
Route::get('/invitations/{token}', [InvitationController::class, 'show']);
Route::post('/invitations/{token}/accept', [InvitationController::class, 'accept']);

// Protected routes
Route::middleware(['auth:sanctum', 'module.permission'])->group(function () {
    // Auth
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::put('/auth/password', [AuthController::class, 'changePassword']);

    // Settings
    Route::get('/settings', [SettingController::class, 'index']);
    Route::put('/settings/{key}', [SettingController::class, 'update']);

    // Dashboard
    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

    // Users
    Route::apiResource('users', UserController::class);

    // Locations
    Route::apiResource('locations', LocationController::class);

    // Products
    Route::apiResource('products', ProductController::class);
    Route::get('/products/{product}/variants', [InventoryOperationsController::class, 'variants']);
    Route::post('/products/{product}/variants', [InventoryOperationsController::class, 'storeVariant']);

    // Scanning, counts, purchasing suggestions, imports and operations reports
    Route::get('/inventory/barcode', [InventoryOperationsController::class, 'barcode']);
    Route::get('/inventory/reorder-suggestions', [InventoryOperationsController::class, 'reorderSuggestions']);
    Route::get('/inventory/reports', [InventoryOperationsController::class, 'report']);
    Route::post('/inventory/import', [InventoryOperationsController::class, 'import']);
    Route::get('/inventory/import-batches', [InventoryOperationsController::class, 'importBatches']);
    Route::delete('/inventory/import-batches/{batch}', [InventoryOperationsController::class, 'undoImport']);
    Route::get('/inventory/stock-counts', [InventoryOperationsController::class, 'counts']);
    Route::post('/inventory/stock-counts', [InventoryOperationsController::class, 'createCount']);
    Route::patch('/inventory/stock-counts/{stockCount}/items/{item}', [InventoryOperationsController::class, 'recordCount']);
    Route::post('/inventory/stock-counts/{stockCount}/complete', [InventoryOperationsController::class, 'completeCount']);
    Route::get('/service-orders', [ServiceOrderController::class, 'index']);
    Route::post('/service-orders', [ServiceOrderController::class, 'store']);
    Route::patch('/service-orders/{serviceOrder}', [ServiceOrderController::class, 'update']);

    // Stock
    Route::get('/stock', [StockController::class, 'index']);
    Route::get('/stock-adjustments', [StockController::class, 'adjustments']);
    Route::put('/stock/{stockItem}', [StockController::class, 'update']);

    // Customers
    Route::apiResource('customers', CustomerController::class);

    // Suppliers
    Route::apiResource('suppliers', SupplierController::class);

    // Sales
    Route::get('/sales', [SaleController::class, 'index']);
    Route::post('/sales', [SaleController::class, 'store']);
    Route::post('/sales/{sale}/returns', [PosReturnController::class, 'store']);
    Route::get('/sales/{sale}', [SaleController::class, 'show']);
    Route::patch('/sales/{sale}/status', [SaleController::class, 'updateStatus']);
    Route::delete('/sales/{sale}', [SaleController::class, 'destroy']);

    // Purchases
    Route::get('/purchases', [PurchaseController::class, 'index']);
    Route::post('/purchases', [PurchaseController::class, 'store']);
    Route::get('/purchases/{purchase}', [PurchaseController::class, 'show']);
    Route::patch('/purchases/{purchase}', [PurchaseController::class, 'update']);
    Route::delete('/purchases/{purchase}', [PurchaseController::class, 'destroy']);

    // Transfers
    Route::get('/transfers', [TransferController::class, 'index']);
    Route::post('/transfers', [TransferController::class, 'store']);
    Route::get('/transfers/{transfer}', [TransferController::class, 'show']);
    Route::patch('/transfers/{transfer}/status', [TransferController::class, 'updateStatus']);
    Route::delete('/transfers/{transfer}', [TransferController::class, 'destroy']);

    // Expenses
    Route::apiResource('expenses', ExpenseController::class);

    // Invitations (admin only)
    Route::get('/invitations', [InvitationController::class, 'index']);
    Route::post('/invitations', [InvitationController::class, 'store']);

    // Cash
    Route::get('/cash', [CashController::class, 'index']);
    Route::post('/cash', [CashController::class, 'store']);
    Route::get('/cash/summary', [CashController::class, 'summary']);

    // Accounting
    Route::get('/accounting/accounts', [AccountController::class, 'index']);
    Route::post('/accounting/accounts', [AccountController::class, 'store']);
    Route::put('/accounting/accounts/{account}', [AccountController::class, 'update']);

    Route::get('/accounting/journal-entries', [JournalEntryController::class, 'index']);
    Route::post('/accounting/journal-entries', [JournalEntryController::class, 'store']);
    Route::put('/accounting/journal-entries/{journalEntry}', [JournalEntryController::class, 'update']);

    Route::get('/accounting/customer-receipts', [AccountingSettlementController::class, 'customerReceipts']);
    Route::post('/accounting/customer-receipts', [AccountingSettlementController::class, 'storeCustomerReceipt']);
    Route::delete('/accounting/customer-receipts/{receipt}', [AccountingSettlementController::class, 'destroyCustomerReceipt']);
    Route::get('/accounting/supplier-payments', [AccountingSettlementController::class, 'supplierPayments']);
    Route::post('/accounting/supplier-payments', [AccountingSettlementController::class, 'storeSupplierPayment']);
    Route::delete('/accounting/supplier-payments/{payment}', [AccountingSettlementController::class, 'destroySupplierPayment']);

    Route::get('/accounting/reports/overview', [AccountingReportController::class, 'overview']);
    Route::get('/accounting/reports/trial-balance', [AccountingReportController::class, 'trialBalance']);
    Route::get('/accounting/reports/profit-loss', [AccountingReportController::class, 'profitAndLoss']);
    Route::get('/accounting/reports/statement-of-financial-position', [AccountingReportController::class, 'statementOfFinancialPosition']);
    Route::get('/accounting/reports/cash-flow', [AccountingReportController::class, 'cashFlow']);
    Route::get('/accounting/reports/tax', [AccountingReportController::class, 'tax']);
    Route::get('/accounting/reports/debtors', [AccountingReportController::class, 'debtors']);
    Route::get('/accounting/reports/creditors', [AccountingReportController::class, 'creditors']);

    // Accounting Periods
    Route::get('/accounting/periods', [AccountingPeriodController::class, 'index']);
    Route::post('/accounting/periods', [AccountingPeriodController::class, 'store']);
    Route::post('/accounting/periods/create-monthly', [AccountingPeriodController::class, 'createMonthly']);
    Route::patch('/accounting/periods/{id}/close', [AccountingPeriodController::class, 'close']);
    Route::patch('/accounting/periods/{id}/reopen', [AccountingPeriodController::class, 'reopen']);
    Route::patch('/accounting/periods/{id}/lock', [AccountingPeriodController::class, 'lock']);
    Route::patch('/accounting/periods/{id}/unlock', [AccountingPeriodController::class, 'unlock']);

    // Approvals
    Route::get('/approvals/pending', [ApprovalController::class, 'pending']);
    Route::get('/approvals/history', [ApprovalController::class, 'history']);
    Route::patch('/approvals/{id}/approve', [ApprovalController::class, 'approve']);
    Route::patch('/approvals/{id}/reject', [ApprovalController::class, 'reject']);

    // Credit Notes
    Route::get('/credit-notes', [CreditNoteController::class, 'index']);
    Route::post('/credit-notes', [CreditNoteController::class, 'store']);
    Route::patch('/credit-notes/{id}/approve', [CreditNoteController::class, 'approve']);
    Route::patch('/credit-notes/{id}/reject', [CreditNoteController::class, 'reject']);
    Route::delete('/credit-notes/{creditNote}', [CreditNoteController::class, 'destroy']);

    // Debit Notes
    Route::get('/debit-notes', [DebitNoteController::class, 'index']);
    Route::post('/debit-notes', [DebitNoteController::class, 'store']);
    Route::patch('/debit-notes/{id}/approve', [DebitNoteController::class, 'approve']);
    Route::patch('/debit-notes/{id}/reject', [DebitNoteController::class, 'reject']);
    Route::delete('/debit-notes/{debitNote}', [DebitNoteController::class, 'destroy']);
});
