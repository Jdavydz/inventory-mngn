<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PurchaseResource;
use App\Models\CashTransaction;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\StockItem;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class PurchaseController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Purchase::with(['supplier', 'location', 'items.product']);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('po_number', 'like', "%{$search}%")
                  ->orWhereHas('supplier', fn ($s) => $s->where('name', 'like', "%{$search}%"));
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('supplier_id')) {
            $query->where('supplier_id', $request->supplier_id);
        }

        if ($request->filled('location_id')) {
            $query->where('location_id', $request->location_id);
        }

        if ($request->filled('from_date')) {
            $query->whereDate('created_at', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('created_at', '<=', $request->to_date);
        }

        return PurchaseResource::collection($query->latest()->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'supplierId' => 'required|exists:suppliers,id',
            'locationId' => 'required|exists:locations,id',
            'items' => 'required|array|min:1',
            'items.*.productId' => 'required|exists:products,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unitCost' => 'required|numeric|min:0',
            'items.*.expiryDate' => 'nullable|date',
            'items.*.batchNumber' => 'nullable|string',
            'tax' => 'numeric|min:0',
            'amountPaid' => 'numeric|min:0',
            'expectedDate' => 'nullable|date',
            'notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data) {
            $subtotal = collect($data['items'])->sum(fn ($i) => $i['unitCost'] * $i['quantity']);
            $tax = $data['tax'] ?? 0;
            $total = $subtotal + $tax;

            $purchase = Purchase::create([
                'po_number' => 'PO-'.strtoupper(uniqid()),
                'supplier_id' => $data['supplierId'],
                'location_id' => $data['locationId'],
                'subtotal' => $subtotal,
                'tax' => $tax,
                'total' => $total,
                'amount_paid' => $data['amountPaid'] ?? 0,
                'status' => 'pending',
                'expected_date' => $data['expectedDate'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                PurchaseItem::create([
                    'purchase_id' => $purchase->id,
                    'product_id' => $item['productId'],
                    'quantity' => $item['quantity'],
                    'received_quantity' => 0,
                    'unit_cost' => $item['unitCost'],
                    'total' => $item['unitCost'] * $item['quantity'],
                    'expiry_date' => $item['expiryDate'] ?? null,
                    'batch_number' => $item['batchNumber'] ?? null,
                ]);
            }

            $purchase->load(['supplier', 'location', 'items.product']);

            return response()->json(new PurchaseResource($purchase), 201);
        });
    }

    public function show(Purchase $purchase): JsonResponse
    {
        $purchase->load(['supplier', 'location', 'items.product']);

        return response()->json(new PurchaseResource($purchase));
    }

    public function update(Request $request, Purchase $purchase, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'status' => 'sometimes|in:pending,received,partial,cancelled',
            'receivedDate' => 'nullable|date',
            'amountPaid' => 'sometimes|numeric|min:0',
            'notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $purchase, $request, $accountingService) {
            $oldStatus = $purchase->status;
            $oldPosted = in_array($oldStatus, ['received', 'partial'], true);

            $purchase->update([
                'status' => $data['status'] ?? $purchase->status,
                'received_date' => $data['receivedDate'] ?? $purchase->received_date,
                'amount_paid' => $data['amountPaid'] ?? $purchase->amount_paid,
                'notes' => $data['notes'] ?? $purchase->notes,
            ]);

            $newPosted = in_array($purchase->status, ['received', 'partial'], true);

            if (! $oldPosted && $newPosted) {
                foreach ($purchase->items as $item) {
                    $item->update(['received_quantity' => $item->quantity]);

                    $stock = StockItem::firstOrNew([
                        'product_id' => $item->product_id,
                        'location_id' => $purchase->location_id,
                        'batch_number' => $item->batch_number,
                    ]);
                    $stock->quantity += $item->quantity;
                    $stock->expiry_date = $item->expiry_date;
                    $stock->save();
                }

            } elseif ($oldPosted && ! $newPosted) {
                foreach ($purchase->items as $item) {
                    $receivedQuantity = (int) $item->received_quantity;
                    if ($receivedQuantity <= 0) {
                        continue;
                    }

                    $stock = StockItem::where('product_id', $item->product_id)
                        ->where('location_id', $purchase->location_id)
                        ->where('batch_number', $item->batch_number)
                        ->first();

                    if ($stock) {
                        $stock->decrement('quantity', $receivedQuantity);
                    }

                    $item->update(['received_quantity' => 0]);
                }
            }

            if (in_array($purchase->status, ['received', 'partial'], true) && $purchase->amount_paid > 0) {
                CashTransaction::updateOrCreate(
                    ['source_type' => 'purchase', 'source_id' => $purchase->id],
                    [
                        'type' => 'purchase',
                        'amount' => min($purchase->amount_paid, $purchase->total),
                        'description' => "Purchase #{$purchase->po_number}",
                        'location_id' => $purchase->location_id,
                        'processed_by_id' => $request->user()->id,
                        'reference' => $purchase->po_number,
                    ]
                );
            } else {
                CashTransaction::query()
                    ->where('source_type', 'purchase')
                    ->where('source_id', $purchase->id)
                    ->delete();
            }

            $purchase->load(['supplier', 'location', 'items.product']);
            $accountingService->syncPurchase($purchase, $request->user());

            return response()->json(new PurchaseResource($purchase));
        });
    }

    public function destroy(Request $request, Purchase $purchase): JsonResponse
    {
        return DB::transaction(function () use ($purchase, $request) {
            // Reverse stock if purchase was received
            if (in_array($purchase->status, ['received', 'partial'], true)) {
                $purchase->loadMissing('items');
                foreach ($purchase->items as $item) {
                    $receivedQuantity = (int) $item->received_quantity;
                    if ($receivedQuantity <= 0) {
                        continue;
                    }

                    $stock = StockItem::where('product_id', $item->product_id)
                        ->where('location_id', $purchase->location_id)
                        ->where('batch_number', $item->batch_number)
                        ->first();

                    if ($stock) {
                        $stock->decrement('quantity', $receivedQuantity);
                    }
                }
            }

            // Delete associated cash transactions
            CashTransaction::query()
                ->where('source_type', 'purchase')
                ->where('source_id', $purchase->id)
                ->delete();

            // Track who deleted
            $purchase->deleted_by_id = $request->user()->id;
            $purchase->save();

            // Soft delete the purchase (observer will handle journal reversal)
            $purchase->delete();

            return response()->json(null, 204);
        });
    }
}
