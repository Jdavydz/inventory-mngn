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
        $query = Purchase::with(['supplier', 'location', 'items.product', 'items.variant']);
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        }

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

        $query->latest();
        if ($request->filled('per_page')) {
            $summary = [
                'pendingCount' => (clone $query)->where('status', 'pending')->count(),
                'partialCount' => (clone $query)->where('status', 'partial')->count(),
                'receivedCount' => (clone $query)->where('status', 'received')->count(),
                'totalAmount' => (float) (clone $query)->sum('total'),
                'receivedSpend' => (float) (clone $query)->where('status', 'received')->sum('total'),
            ];

            return PurchaseResource::collection($query->paginate(min(100, max(1, $request->integer('per_page')))))
                ->additional(['meta' => ['summary' => $summary]]);
        }

        return PurchaseResource::collection($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'supplierId' => 'required|exists:suppliers,id',
            'locationId' => 'required|exists:locations,id',
            'items' => 'required|array|min:1',
            'items.*.productId' => 'required|exists:products,id',
            'items.*.productVariantId' => 'nullable|exists:product_variants,id',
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
                    'product_variant_id' => $item['productVariantId'] ?? null,
                    'quantity' => $item['quantity'],
                    'received_quantity' => 0,
                    'unit_cost' => $item['unitCost'],
                    'total' => $item['unitCost'] * $item['quantity'],
                    'expiry_date' => $item['expiryDate'] ?? null,
                    'batch_number' => $item['batchNumber'] ?? null,
                ]);
            }

            $purchase->load(['supplier', 'location', 'items.product', 'items.variant']);

            return response()->json(new PurchaseResource($purchase), 201);
        });
    }

    public function show(Purchase $purchase): JsonResponse
    {
        $purchase->load(['supplier', 'location', 'items.product', 'items.variant']);

        return response()->json(new PurchaseResource($purchase));
    }

    public function update(Request $request, Purchase $purchase, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'status' => 'sometimes|in:pending,received,partial,cancelled',
            'receivedQuantities' => 'sometimes|array',
            'receivedQuantities.*' => 'integer|min:0',
            'receivedDate' => 'nullable|date',
            'amountPaid' => 'sometimes|numeric|min:0',
            'notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $purchase, $request, $accountingService) {
            $oldStatus = $purchase->status;
            $purchase->loadMissing('items');

            if ($oldStatus === 'cancelled' || ($oldStatus === 'received' && isset($data['status']) && ! in_array($data['status'], ['cancelled', 'received'], true))) {
                abort(422, 'This purchase cannot move back to an earlier status.');
            }

            if (isset($data['receivedQuantities']) || ($data['status'] ?? null) === 'received') {
                foreach ($purchase->items as $item) {
                    $previousQuantity = (int) $item->received_quantity;
                    $desiredQuantity = ($data['status'] ?? null) === 'received'
                        ? (int) $item->quantity
                        : (int) ($data['receivedQuantities'][$item->id] ?? $previousQuantity);

                    if ($desiredQuantity > (int) $item->quantity) {
                        abort(422, 'Received quantity cannot exceed the ordered quantity.');
                    }
                    if ($desiredQuantity < $previousQuantity) {
                        abort(422, 'Received quantities cannot be reduced. Use a debit note to record a supplier return.');
                    }

                    $delta = $desiredQuantity - $previousQuantity;
                    if ($delta !== 0) {
                        $stock = StockItem::firstOrNew([
                            'product_id' => $item->product_id,
                            'product_variant_id' => $item->product_variant_id,
                            'location_id' => $purchase->location_id,
                            'batch_number' => $item->batch_number,
                        ]);
                        $stock->quantity = max(0, (int) $stock->quantity + $delta);
                        $stock->expiry_date = $item->expiry_date;
                        $stock->save();
                        $item->update(['received_quantity' => $desiredQuantity]);
                    }
                }
            }

            $allReceived = $purchase->items->every(fn ($item) => (int) $item->fresh()->received_quantity === (int) $item->quantity);
            $anyReceived = $purchase->items->contains(fn ($item) => (int) $item->fresh()->received_quantity > 0);
            $status = $data['status'] ?? $oldStatus;
            if (isset($data['receivedQuantities'])) {
                $status = $allReceived ? 'received' : ($anyReceived ? 'partial' : 'pending');
            } elseif (($data['status'] ?? null) === 'partial') {
                $status = $allReceived ? 'received' : ($anyReceived ? 'partial' : 'pending');
            }

            $purchase->update([
                'status' => $status,
                'received_date' => $data['receivedDate'] ?? $purchase->received_date,
                'amount_paid' => $data['amountPaid'] ?? $purchase->amount_paid,
                'notes' => $data['notes'] ?? $purchase->notes,
            ]);

            if ($purchase->status === 'cancelled' && in_array($oldStatus, ['received', 'partial'], true)) {
                foreach ($purchase->items as $item) {
                    $receivedQuantity = (int) $item->received_quantity;
                    if ($receivedQuantity <= 0) {
                        continue;
                    }

                    $stock = StockItem::where('product_id', $item->product_id)
                        ->where('product_variant_id', $item->product_variant_id)
                        ->where('location_id', $purchase->location_id)
                        ->where('batch_number', $item->batch_number)
                        ->first();

                    if ($stock) {
                        if ((int) $stock->quantity < $receivedQuantity) {
                            abort(422, 'This purchase cannot be cancelled because some received stock has already been used.');
                        }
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

            $purchase->load(['supplier', 'location', 'items.product', 'items.variant']);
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
