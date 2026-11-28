<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CreditNote;
use App\Models\CreditNoteItem;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Services\AccountingService;
use App\Services\ApprovalService;
use App\Services\PosReturnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PosReturnController extends Controller
{
    public function store(Request $request, Sale $sale, ApprovalService $approvalService, AccountingService $accountingService, PosReturnService $returnService): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => 'nullable|exists:customers,id',
            'refund_method' => 'required|in:store_credit,cash',
            'restock' => 'sometimes|boolean',
            'notes' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1',
            'items.*.sale_item_id' => 'required|integer|distinct',
            'items.*.quantity' => 'required|integer|min:1',
        ]);

        if ($sale->status !== 'completed') {
            return response()->json(['message' => 'Only completed sales can be returned.'], 422);
        }

        $customerId = $sale->customer_id ?? ($validated['customer_id'] ?? null);
        if (! $customerId || ($sale->customer_id && (int) $customerId !== (int) $sale->customer_id)) {
            return response()->json(['message' => 'Select the customer from the original sale to issue this return.'], 422);
        }

        $creditNote = DB::transaction(function () use ($validated, $sale, $customerId, $request, $approvalService, $accountingService, $returnService) {
            $items = [];
            $total = 0.0;
            foreach ($validated['items'] as $requestItem) {
                $saleItem = SaleItem::query()->with('product')->where('sale_id', $sale->id)
                    ->whereKey($requestItem['sale_item_id'])->lockForUpdate()->first();
                if (! $saleItem) {
                    abort(422, 'A returned item does not belong to this sale.');
                }

                $alreadyReturned = CreditNoteItem::query()
                    ->where('sale_item_id', $saleItem->id)
                    ->whereHas('creditNote', fn ($query) => $query->whereIn('status', ['pending_approval', 'approved']))
                    ->sum('quantity');
                if ((int) $requestItem['quantity'] > (int) $saleItem->quantity - (int) $alreadyReturned) {
                    abort(422, "Return quantity exceeds the remaining quantity for {$saleItem->product->name}.");
                }

                $discount = round(((float) $saleItem->discount / max(1, (int) $saleItem->quantity)) * (int) $requestItem['quantity'], 2);
                $lineTotal = ((float) $saleItem->unit_price * (int) $requestItem['quantity']) - $discount;
                $total += $lineTotal;
                $items[] = [
                    'sale_item_id' => $saleItem->id,
                    'product_id' => $saleItem->product_id,
                    'description' => $saleItem->product->name,
                    'quantity' => $requestItem['quantity'],
                    'unit_price' => $saleItem->unit_price,
                    'discount' => $discount,
                    'total' => $lineTotal,
                ];
            }

            $note = CreditNote::create([
                'credit_note_number' => 'CN-'.now()->format('YmdHis').'-'.Str::upper(Str::random(4)),
                'sale_id' => $sale->id,
                'customer_id' => $customerId,
                'location_id' => $sale->location_id,
                'issued_by_id' => $request->user()->id,
                'issue_date' => now()->toDateString(),
                'subtotal' => $total,
                'discount' => 0,
                'tax' => 0,
                'total' => $total,
                'reason' => 'return',
                'notes' => $validated['notes'] ?? null,
                'status' => $approvalService->requiresApproval('credit_note') ? 'pending_approval' : 'approved',
                'restock' => $validated['restock'] ?? true,
                'refund_method' => $validated['refund_method'],
            ]);
            $note->items()->createMany($items);

            if ($note->status === 'pending_approval') {
                $approvalService->submitForApproval('credit_note', $note->id, $request->user());
            } else {
                $returnService->fulfill($note->load('items'), $request->user(), $accountingService);
            }

            $approvedQuantityReturned = CreditNoteItem::query()
                ->whereIn('sale_item_id', $sale->items()->select('id'))
                ->whereHas('creditNote', fn ($query) => $query->where('status', 'approved'))
                ->sum('quantity');
            if ($approvedQuantityReturned >= (int) $sale->items()->sum('quantity')) {
                $sale->update(['status' => 'refunded']);
            }

            return $note->load(['customer', 'sale', 'location', 'issuedBy', 'items.product']);
        });

        return response()->json($creditNote, 201);
    }
}
