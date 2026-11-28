<?php

namespace App\Services;

use App\Models\Account;
use App\Models\CashTransaction;
use App\Models\CreditNote;
use App\Models\Customer;
use App\Models\CustomerReceipt;
use App\Models\DebitNote;
use App\Models\Expense;
use App\Models\JournalEntry;
use App\Models\Purchase;
use App\Models\Sale;
use App\Models\Supplier;
use App\Models\SupplierPayment;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AccountingService
{
    public function __construct(
        protected PeriodLockService $periodLockService
    ) {}

    private const DEFAULT_ACCOUNTS = [
        ['code' => '1000', 'name' => 'Cash on Hand', 'type' => 'asset', 'category' => 'current_asset', 'is_system' => true],
        ['code' => '1010', 'name' => 'Bank', 'type' => 'asset', 'category' => 'current_asset', 'is_system' => true],
        ['code' => '1100', 'name' => 'Accounts Receivable', 'type' => 'asset', 'category' => 'current_asset', 'is_system' => true],
        ['code' => '1200', 'name' => 'Inventory', 'type' => 'asset', 'category' => 'current_asset', 'is_system' => true],
        ['code' => '1300', 'name' => 'Tax Receivable', 'type' => 'asset', 'category' => 'current_asset', 'is_system' => true],
        ['code' => '2000', 'name' => 'Accounts Payable', 'type' => 'liability', 'category' => 'current_liability', 'is_system' => true],
        ['code' => '2100', 'name' => 'Tax Payable', 'type' => 'liability', 'category' => 'current_liability', 'is_system' => true],
        ['code' => '2200', 'name' => 'Accrued Expenses', 'type' => 'liability', 'category' => 'current_liability', 'is_system' => true],
        ['code' => '3000', 'name' => 'Owner Equity', 'type' => 'equity', 'category' => 'equity', 'is_system' => true],
        ['code' => '3200', 'name' => 'Owner Contributions', 'type' => 'equity', 'category' => 'equity', 'is_system' => true],
        ['code' => '3300', 'name' => 'Owner Drawings', 'type' => 'equity', 'category' => 'equity', 'is_system' => true],
        ['code' => '4000', 'name' => 'Sales Revenue', 'type' => 'income', 'category' => 'operating_income', 'is_system' => true],
        ['code' => '4100', 'name' => 'Other Income', 'type' => 'income', 'category' => 'other_income', 'is_system' => true],
        ['code' => '5000', 'name' => 'Cost of Sales', 'type' => 'expense', 'category' => 'cost_of_sales', 'is_system' => true],
        ['code' => '5100', 'name' => 'Salaries Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
        ['code' => '5110', 'name' => 'Logistics Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
        ['code' => '5120', 'name' => 'Utilities Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
        ['code' => '5130', 'name' => 'Rent Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
        ['code' => '5140', 'name' => 'Maintenance Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
        ['code' => '5150', 'name' => 'Marketing Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
        ['code' => '5160', 'name' => 'Miscellaneous Expense', 'type' => 'expense', 'category' => 'operating_expense', 'is_system' => true],
    ];

    public function ensureDefaultAccounts(): void
    {
        foreach (self::DEFAULT_ACCOUNTS as $account) {
            Account::updateOrCreate(
                ['code' => $account['code']],
                $account + ['is_active' => true]
            );
        }
    }

    public function createManualEntry(array $data, User $user): JournalEntry
    {
        return $this->persistEntry($data, $user);
    }

    public function updateManualEntry(JournalEntry $entry, array $data, User $user): JournalEntry
    {
        if ($entry->source_type !== 'manual') {
            throw ValidationException::withMessages([
                'entry' => 'Only manual journal entries can be edited.',
            ]);
        }

        return $this->persistEntry($data, $user, $entry);
    }

    public function syncSale(Sale $sale, User $user): void
    {
        $this->ensureDefaultAccounts();

        if ($sale->status !== 'completed') {
            $this->removeSourceEntry('sale', $sale->id);

            if ($sale->customer_id) {
                $this->refreshCustomerBalance((int) $sale->customer_id);
            }

            return;
        }

        $sale->loadMissing(['items.product', 'customer']);

        $cashReceived = round(min($sale->amount_paid, $sale->total), 2);
        $receivable = round(max($sale->total - $cashReceived, 0), 2);
        $revenue = round($sale->subtotal - $sale->discount, 2);
        $tax = round($sale->tax, 2);
        $costOfSales = round(
            $sale->items->sum(fn ($item) => ($item->product->cost_price ?? 0) * $item->quantity),
            2
        );

        $lines = [];

        if ($cashReceived > 0) {
            $lines[] = $this->line($this->cashAccountCode($sale->payment_method), $cashReceived, 0, 'Cash received', null, null, $sale->location_id);
        }

        if ($receivable > 0 && $sale->customer_id) {
            $lines[] = $this->line('1100', $receivable, 0, 'Credit sale receivable', 'customer', (int) $sale->customer_id, $sale->location_id);
        }

        if ($revenue > 0) {
            $lines[] = $this->line('4000', 0, $revenue, 'Sales revenue', null, null, $sale->location_id);
        }

        if ($tax > 0) {
            $lines[] = $this->line('2100', 0, $tax, 'Output tax', null, null, $sale->location_id);
        }

        if ($costOfSales > 0) {
            $lines[] = $this->line('5000', $costOfSales, 0, 'Cost of sales', null, null, $sale->location_id);
            $lines[] = $this->line('1200', 0, $costOfSales, 'Inventory movement', null, null, $sale->location_id);
        }

        $this->upsertSourceEntry(
            'sale',
            $sale->id,
            [
                'entryDate' => $sale->created_at->toDateString(),
                'reference' => $sale->invoice_number,
                'description' => "Sale {$sale->invoice_number}",
                'lines' => $lines,
            ],
            $user
        );

        if ($sale->customer_id) {
            $this->refreshCustomerBalance((int) $sale->customer_id);
        }
    }

    public function syncPurchase(Purchase $purchase, User $user): void
    {
        $this->ensureDefaultAccounts();

        if (! in_array($purchase->status, ['received', 'partial'], true)) {
            $this->removeSourceEntry('purchase', $purchase->id);
            $this->refreshSupplierBalance((int) $purchase->supplier_id);

            return;
        }

        $inventory = round($purchase->subtotal, 2);
        $tax = round($purchase->tax, 2);
        $cashPaid = round(min($purchase->amount_paid, $purchase->total), 2);
        $payable = round(max($purchase->total - $cashPaid, 0), 2);

        $lines = [];

        if ($inventory > 0) {
            $lines[] = $this->line('1200', $inventory, 0, 'Inventory purchase', null, null, $purchase->location_id);
        }

        if ($tax > 0) {
            $lines[] = $this->line('1300', $tax, 0, 'Input tax', null, null, $purchase->location_id);
        }

        if ($cashPaid > 0) {
            $lines[] = $this->line('1000', 0, $cashPaid, 'Purchase payment', null, null, $purchase->location_id);
        }

        if ($payable > 0) {
            $lines[] = $this->line('2000', 0, $payable, 'Supplier payable', 'supplier', (int) $purchase->supplier_id, $purchase->location_id);
        }

        $this->upsertSourceEntry(
            'purchase',
            $purchase->id,
            [
                'entryDate' => ($purchase->received_date ?? $purchase->updated_at ?? now())->toDateString(),
                'reference' => $purchase->po_number,
                'description' => "Purchase {$purchase->po_number}",
                'lines' => $lines,
            ],
            $user
        );

        $this->refreshSupplierBalance((int) $purchase->supplier_id);
    }

    public function syncCustomerReceipt(CustomerReceipt $receipt, User $user): void
    {
        $this->ensureDefaultAccounts();

        $this->upsertSourceEntry(
            'customer_receipt',
            $receipt->id,
            [
                'entryDate' => $receipt->receipt_date->toDateString(),
                'reference' => $receipt->reference,
                'description' => $receipt->notes ?: 'Customer receipt',
                'lines' => [
                    $this->line($this->cashAccountCode($receipt->payment_method), $receipt->amount, 0, 'Customer receipt', null, null, $receipt->location_id),
                    $this->line('1100', 0, $receipt->amount, 'Receivable settlement', 'customer', (int) $receipt->customer_id, $receipt->location_id),
                ],
            ],
            $user
        );

        $this->refreshCustomerBalance((int) $receipt->customer_id);
    }

    public function syncSupplierPayment(SupplierPayment $payment, User $user): void
    {
        $this->ensureDefaultAccounts();

        $this->upsertSourceEntry(
            'supplier_payment',
            $payment->id,
            [
                'entryDate' => $payment->payment_date->toDateString(),
                'reference' => $payment->reference,
                'description' => $payment->notes ?: 'Supplier payment',
                'lines' => [
                    $this->line('2000', $payment->amount, 0, 'Payable settlement', 'supplier', (int) $payment->supplier_id, $payment->location_id),
                    $this->line($this->cashAccountCode($payment->payment_method), 0, $payment->amount, 'Supplier payment', null, null, $payment->location_id),
                ],
            ],
            $user
        );

        $this->refreshSupplierBalance((int) $payment->supplier_id);
    }

    public function syncCreditNote(CreditNote $creditNote, User $user): void
    {
        $this->ensureDefaultAccounts();

        // Credit notes reduce customer balance and sales revenue
        // DR Sales Returns/Allowances (contra-revenue) CR A/R
        $this->upsertSourceEntry(
            'credit_note',
            $creditNote->id,
            [
                'entryDate' => $creditNote->issue_date->toDateString(),
                'reference' => $creditNote->credit_note_number,
                'description' => "Credit Note: {$creditNote->reason}",
                'lines' => [
                    $this->line('4100', $creditNote->total, 0, 'Sales return/allowance', null, null, $creditNote->location_id),
                    $creditNote->refund_method === 'cash'
                        ? $this->line('1000', 0, $creditNote->total, 'Cash refund', null, null, $creditNote->location_id)
                        : $this->line('1100', 0, $creditNote->total, 'A/R reduction', 'customer', (int) $creditNote->customer_id, $creditNote->location_id),
                ],
            ],
            $user
        );

        $this->refreshCustomerBalance((int) $creditNote->customer_id);
    }

    public function syncDebitNote(DebitNote $debitNote, User $user): void
    {
        $this->ensureDefaultAccounts();

        // Debit notes reduce supplier balance and purchase costs
        // DR A/P CR Purchase Returns/Inventory Returns
        $this->upsertSourceEntry(
            'debit_note',
            $debitNote->id,
            [
                'entryDate' => $debitNote->issue_date->toDateString(),
                'reference' => $debitNote->debit_note_number,
                'description' => "Debit Note: {$debitNote->reason}",
                'lines' => [
                    $this->line('2000', $debitNote->total, 0, 'A/P reduction', 'supplier', (int) $debitNote->supplier_id, $debitNote->location_id),
                    $this->line('1200', 0, $debitNote->total, 'Inventory/purchase return', null, null, $debitNote->location_id),
                ],
            ],
            $user
        );

        $this->refreshSupplierBalance((int) $debitNote->supplier_id);
    }

    public function syncExpense(Expense $expense, User $user): void
    {
        $this->ensureDefaultAccounts();

        $accountCode = match ($expense->category) {
            'salaries' => '5100',
            'logistics' => '5110',
            'utilities' => '5120',
            'rent' => '5130',
            'maintenance' => '5140',
            'marketing' => '5150',
            default => '5160',
        };

        $this->upsertSourceEntry(
            'expense',
            $expense->id,
            [
                'entryDate' => $expense->date->toDateString(),
                'reference' => 'EXP-'.$expense->id,
                'description' => $expense->description,
                'lines' => [
                    $this->line($accountCode, $expense->amount, 0, $expense->description, null, null, $expense->location_id),
                    $this->line('1000', 0, $expense->amount, $expense->description, null, null, $expense->location_id),
                ],
            ],
            $user
        );
    }

    public function syncCashTransaction(CashTransaction $cashTransaction, User $user): void
    {
        $this->ensureDefaultAccounts();

        $lines = match ($cashTransaction->type) {
            'deposit' => [
                $this->line('1000', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('3200', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
            'withdrawal' => [
                $this->line('3300', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('1000', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
            'salary' => [
                $this->line('5100', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('1000', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
            'logistics' => [
                $this->line('5110', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('1000', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
            'sale' => [
                $this->line('1000', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('4000', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
            'purchase' => [
                $this->line('1200', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('1000', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
            default => [
                $this->line('5160', $cashTransaction->amount, 0, $cashTransaction->description, null, null, $cashTransaction->location_id),
                $this->line('1000', 0, $cashTransaction->amount, $cashTransaction->description, null, null, $cashTransaction->location_id),
            ],
        };

        $this->upsertSourceEntry(
            'cash_transaction',
            $cashTransaction->id,
            [
                'entryDate' => $cashTransaction->created_at->toDateString(),
                'reference' => $cashTransaction->reference,
                'description' => $cashTransaction->description,
                'lines' => $lines,
            ],
            $user
        );
    }

    public function removeSourceEntry(string $sourceType, int|string $sourceId): void
    {
        JournalEntry::query()
            ->where('source_type', $sourceType)
            ->where('source_id', $sourceId)
            ->delete();
    }

    public function trialBalance(?string $fromDate, ?string $toDate): array
    {
        $query = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'lines.account_id')
            ->select(
                'accounts.id',
                'accounts.code',
                'accounts.name',
                'accounts.type',
                DB::raw('ROUND(SUM(lines.debit), 2) as total_debit'),
                DB::raw('ROUND(SUM(lines.credit), 2) as total_credit')
            )
            ->groupBy('accounts.id', 'accounts.code', 'accounts.name', 'accounts.type')
            ->orderBy('accounts.code');

        $this->applyDateFilter($query, $fromDate, $toDate);

        $rows = collect($query->get())->map(function ($row) {
            $normalBalance = in_array($row->type, ['asset', 'expense'], true)
                ? round($row->total_debit - $row->total_credit, 2)
                : round($row->total_credit - $row->total_debit, 2);

            return [
                'accountId' => $row->id,
                'code' => $row->code,
                'name' => $row->name,
                'type' => $row->type,
                'totalDebit' => (float) $row->total_debit,
                'totalCredit' => (float) $row->total_credit,
                'balance' => $normalBalance,
            ];
        })->values();

        return [
            'accounts' => $rows,
            'totals' => [
                'debits' => round($rows->sum('totalDebit'), 2),
                'credits' => round($rows->sum('totalCredit'), 2),
            ],
        ];
    }

    public function profitAndLoss(?string $fromDate, ?string $toDate): array
    {
        $trialBalance = collect($this->trialBalance($fromDate, $toDate)['accounts']);
        $income = $trialBalance
            ->where('type', 'income')
            ->map(fn ($row) => $row + ['amount' => round($row['totalCredit'] - $row['totalDebit'], 2)])
            ->values();
        $expenses = $trialBalance
            ->where('type', 'expense')
            ->map(fn ($row) => $row + ['amount' => round($row['totalDebit'] - $row['totalCredit'], 2)])
            ->values();

        $totalIncome = round($income->sum('amount'), 2);
        $totalExpenses = round($expenses->sum('amount'), 2);

        return [
            'income' => $income,
            'expenses' => $expenses,
            'totals' => [
                'income' => $totalIncome,
                'expenses' => $totalExpenses,
                'netProfit' => round($totalIncome - $totalExpenses, 2),
            ],
        ];
    }

    public function statementOfFinancialPosition(?string $toDate): array
    {
        $trialBalance = collect($this->trialBalance(null, $toDate)['accounts']);
        $earnings = $this->profitAndLoss(null, $toDate)['totals']['netProfit'];

        $assets = $trialBalance
            ->where('type', 'asset')
            ->map(fn ($row) => $row + ['amount' => $row['balance']])
            ->values();
        $liabilities = $trialBalance
            ->where('type', 'liability')
            ->map(fn ($row) => $row + ['amount' => $row['balance']])
            ->values();
        $equity = $trialBalance
            ->where('type', 'equity')
            ->map(fn ($row) => $row + ['amount' => $row['balance']])
            ->values();
        $equity->push([
            'accountId' => null,
            'code' => 'CURRENT',
            'name' => 'Current Earnings',
            'type' => 'equity',
            'amount' => $earnings,
        ]);

        return [
            'assets' => $assets,
            'liabilities' => $liabilities,
            'equity' => $equity,
            'totals' => [
                'assets' => round($assets->sum('amount'), 2),
                'liabilities' => round($liabilities->sum('amount'), 2),
                'equity' => round($equity->sum('amount'), 2),
            ],
        ];
    }

    public function debtors(?string $toDate): array
    {
        $rows = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('customers', 'customers.id', '=', 'lines.party_id')
            ->where('lines.party_type', 'customer')
            ->whereExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('accounts')
                    ->whereColumn('accounts.id', 'lines.account_id')
                    ->where('accounts.code', '1100');
            })
            ->when($toDate, fn ($query) => $query->whereDate('entries.entry_date', '<=', $toDate))
            ->select(
                'customers.id',
                'customers.name',
                DB::raw('ROUND(SUM(lines.debit - lines.credit), 2) as balance')
            )
            ->groupBy('customers.id', 'customers.name')
            ->havingRaw('ROUND(SUM(lines.debit - lines.credit), 2) > 0')
            ->orderByDesc('balance')
            ->get();

        return ['items' => $rows];
    }

    public function creditors(?string $toDate): array
    {
        $rows = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('suppliers', 'suppliers.id', '=', 'lines.party_id')
            ->where('lines.party_type', 'supplier')
            ->whereExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('accounts')
                    ->whereColumn('accounts.id', 'lines.account_id')
                    ->where('accounts.code', '2000');
            })
            ->when($toDate, fn ($query) => $query->whereDate('entries.entry_date', '<=', $toDate))
            ->select(
                'suppliers.id',
                'suppliers.name',
                DB::raw('ROUND(SUM(lines.credit - lines.debit), 2) as balance')
            )
            ->groupBy('suppliers.id', 'suppliers.name')
            ->havingRaw('ROUND(SUM(lines.credit - lines.debit), 2) > 0')
            ->orderByDesc('balance')
            ->get();

        return ['items' => $rows];
    }

    public function taxReport(?string $fromDate, ?string $toDate): array
    {
        $baseQuery = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'lines.account_id');
        $this->applyDateFilter($baseQuery, $fromDate, $toDate);

        $outputTax = (clone $baseQuery)
            ->where('accounts.code', '2100')
            ->selectRaw('ROUND(COALESCE(SUM(lines.credit - lines.debit), 0), 2) as amount')
            ->value('amount');

        $inputTax = (clone $baseQuery)
            ->where('accounts.code', '1300')
            ->selectRaw('ROUND(COALESCE(SUM(lines.debit - lines.credit), 0), 2) as amount')
            ->value('amount');

        return [
            'outputTax' => (float) $outputTax,
            'inputTax' => (float) $inputTax,
            'netTaxPayable' => round((float) $outputTax - (float) $inputTax, 2),
        ];
    }

    public function cashFlow(?string $fromDate, ?string $toDate): array
    {
        $rows = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'lines.account_id')
            ->whereIn('accounts.code', ['1000', '1010'])
            ->select(
                'entries.source_type',
                DB::raw('ROUND(SUM(lines.debit), 2) as inflow'),
                DB::raw('ROUND(SUM(lines.credit), 2) as outflow')
            )
            ->groupBy('entries.source_type');
        $this->applyDateFilter($rows, $fromDate, $toDate);

        $mapped = collect($rows->get())->map(function ($row) {
            $section = in_array($row->source_type, ['deposit', 'withdrawal'], true)
                ? 'financing'
                : 'operating';

            return [
                'sourceType' => $row->source_type ?? 'manual',
                'section' => $section,
                'inflow' => (float) $row->inflow,
                'outflow' => (float) $row->outflow,
                'net' => round((float) $row->inflow - (float) $row->outflow, 2),
            ];
        })->values();

        return [
            'items' => $mapped,
            'totals' => [
                'inflow' => round($mapped->sum('inflow'), 2),
                'outflow' => round($mapped->sum('outflow'), 2),
                'netChange' => round($mapped->sum('net'), 2),
            ],
        ];
    }

    public function overview(?string $fromDate, ?string $toDate): array
    {
        return [
            'trialBalance' => $this->trialBalance($fromDate, $toDate),
            'profitAndLoss' => $this->profitAndLoss($fromDate, $toDate),
            'incomeStatement' => $this->profitAndLoss($fromDate, $toDate),
            'statementOfFinancialPosition' => $this->statementOfFinancialPosition($toDate),
            'cashFlow' => $this->cashFlow($fromDate, $toDate),
            'tax' => $this->taxReport($fromDate, $toDate),
            'debtors' => $this->debtors($toDate),
            'creditors' => $this->creditors($toDate),
        ];
    }

    private function upsertSourceEntry(string $sourceType, int|string $sourceId, array $data, User $user): JournalEntry
    {
        $entry = JournalEntry::query()
            ->where('source_type', $sourceType)
            ->where('source_id', $sourceId)
            ->first();

        return $this->persistEntry($data + [
            'sourceType' => $sourceType,
            'sourceId' => $sourceId,
        ], $user, $entry);
    }

    private function persistEntry(array $data, User $user, ?JournalEntry $entry = null): JournalEntry
    {
        $this->ensureDefaultAccounts();

        // Validate posting date is not in a locked period
        $this->periodLockService->validatePostingDate($data['entryDate']);

        $lines = collect($data['lines'] ?? [])->map(function ($line) {
            return [
                'account_id' => (int) $line['accountId'],
                'location_id' => $line['locationId'] ?? null,
                'party_type' => $line['partyType'] ?? null,
                'party_id' => $line['partyId'] ?? null,
                'description' => $line['description'] ?? null,
                'debit' => round((float) ($line['debit'] ?? 0), 2),
                'credit' => round((float) ($line['credit'] ?? 0), 2),
            ];
        });

        $this->validateLines($lines);

        return DB::transaction(function () use ($data, $user, $entry, $lines) {
            $journalEntry = $entry ?? new JournalEntry;
            $journalEntry->fill([
                'entry_number' => $journalEntry->exists ? $journalEntry->entry_number : $this->nextEntryNumber(),
                'entry_date' => $data['entryDate'],
                'source_type' => $data['sourceType'] ?? 'manual',
                'source_id' => $data['sourceId'] ?? null,
                'reference' => $data['reference'] ?? null,
                'description' => $data['description'],
                'created_by_id' => $user->id,
                'posted_at' => now(),
            ]);
            $journalEntry->save();

            $journalEntry->lines()->delete();
            $journalEntry->lines()->createMany($lines->all());

            return $journalEntry->load(['createdBy', 'lines.account']);
        });
    }

    private function validateLines(Collection $lines): void
    {
        if ($lines->count() < 2) {
            throw ValidationException::withMessages([
                'lines' => 'A journal entry needs at least two lines.',
            ]);
        }

        $debits = round($lines->sum('debit'), 2);
        $credits = round($lines->sum('credit'), 2);

        if ($debits <= 0 || $credits <= 0 || abs($debits - $credits) > 0.009) {
            throw ValidationException::withMessages([
                'lines' => 'Journal entry debits and credits must balance.',
            ]);
        }

        $accountIds = $lines->pluck('account_id')->all();
        $activeAccounts = Account::query()
            ->whereIn('id', $accountIds)
            ->where('is_active', true)
            ->count();

        if ($activeAccounts !== count(array_unique($accountIds))) {
            throw ValidationException::withMessages([
                'lines' => 'Each line must reference an active account.',
            ]);
        }
    }

    private function nextEntryNumber(): string
    {
        $prefix = 'JE-'.now()->format('Ymd');
        $count = JournalEntry::query()
            ->where('entry_number', 'like', $prefix.'-%')
            ->count() + 1;

        return sprintf('%s-%04d', $prefix, $count);
    }

    private function line(string $accountCode, float $debit, float $credit, ?string $description, ?string $partyType, ?int $partyId, ?int $locationId): array
    {
        return [
            'accountId' => $this->accountId($accountCode),
            'debit' => round($debit, 2),
            'credit' => round($credit, 2),
            'description' => $description,
            'partyType' => $partyType,
            'partyId' => $partyId,
            'locationId' => $locationId,
        ];
    }

    private function accountId(string $code): int
    {
        $account = Account::query()->where('code', $code)->first();

        if (! $account) {
            throw ValidationException::withMessages([
                'account' => "Missing default account {$code}.",
            ]);
        }

        return (int) $account->id;
    }

    private function cashAccountCode(?string $paymentMethod): string
    {
        return in_array($paymentMethod, ['card', 'transfer'], true) ? '1010' : '1000';
    }

    private function refreshCustomerBalance(int $customerId): void
    {
        $customer = Customer::query()->find($customerId);

        if (! $customer) {
            return;
        }

        $balance = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'lines.account_id')
            ->where('lines.party_type', 'customer')
            ->where('lines.party_id', $customerId)
            ->where('accounts.code', '1100')
            ->sum(DB::raw('lines.debit - lines.credit'));

        $totalPurchases = Sale::query()
            ->where('customer_id', $customerId)
            ->where('status', 'completed')
            ->sum('total');

        $customer->update([
            'balance' => round((float) $balance, 2),
            'total_purchases' => round((float) $totalPurchases, 2),
        ]);
    }

    private function refreshSupplierBalance(int $supplierId): void
    {
        $supplier = Supplier::query()->find($supplierId);

        if (! $supplier) {
            return;
        }

        $balance = DB::table('journal_entry_lines as lines')
            ->join('journal_entries as entries', 'entries.id', '=', 'lines.journal_entry_id')
            ->join('accounts', 'accounts.id', '=', 'lines.account_id')
            ->where('lines.party_type', 'supplier')
            ->where('lines.party_id', $supplierId)
            ->where('accounts.code', '2000')
            ->sum(DB::raw('lines.credit - lines.debit'));

        $supplier->update([
            'balance' => round((float) $balance, 2),
        ]);
    }

    private function applyDateFilter($query, ?string $fromDate, ?string $toDate): void
    {
        if ($fromDate) {
            $query->whereDate('entries.entry_date', '>=', Carbon::parse($fromDate)->toDateString());
        }

        if ($toDate) {
            $query->whereDate('entries.entry_date', '<=', Carbon::parse($toDate)->toDateString());
        }
    }
}
