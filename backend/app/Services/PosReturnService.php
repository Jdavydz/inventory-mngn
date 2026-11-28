<?php

namespace App\Services;

use App\Models\CashTransaction;
use App\Models\CreditNote;
use App\Models\CreditNoteItem;
use App\Models\Sale;
use App\Models\StockItem;
use App\Models\User;

class PosReturnService
{
    public function fulfill(CreditNote $creditNote, User $user, AccountingService $accountingService): void
    {
        if ($creditNote->restock) {
            foreach ($creditNote->items as $item) {
                if (! $item->product_id) {
                    continue;
                }

                $stock = StockItem::firstOrNew([
                    'product_id' => $item->product_id,
                    'location_id' => $creditNote->location_id,
                    'batch_number' => null,
                    'expiry_date' => null,
                ]);
                $stock->quantity = (int) $stock->quantity + (int) $item->quantity;
                $stock->save();
            }
        }

        $accountingService->syncCreditNote($creditNote, $user);

        if ($creditNote->refund_method === 'cash') {
            CashTransaction::updateOrCreate(
                ['source_type' => 'credit_note_refund', 'source_id' => $creditNote->id],
                [
                    'type' => 'customer_refund',
                    'amount' => $creditNote->total,
                    'description' => "POS return #{$creditNote->credit_note_number}",
                    'location_id' => $creditNote->location_id,
                    'processed_by_id' => $user->id,
                    'reference' => $creditNote->credit_note_number,
                ],
            );
        }

        if ($creditNote->sale_id) {
            $sale = Sale::with('items')->find($creditNote->sale_id);
            if ($sale) {
                $returnedQuantity = CreditNoteItem::query()
                    ->whereIn('sale_item_id', $sale->items->pluck('id'))
                    ->whereHas('creditNote', fn ($query) => $query->where('status', 'approved'))
                    ->sum('quantity');
                if ($returnedQuantity >= $sale->items->sum('quantity')) {
                    $sale->update(['status' => 'refunded']);
                }
            }
        }
    }
}
