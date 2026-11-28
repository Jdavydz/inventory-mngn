<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SaleResource;
use App\Models\CashTransaction;
use App\Models\ProductVariant;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\StockItem;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class SaleController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Sale::with(['customer', 'location', 'soldBy', 'items.product', 'items.variant']);
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        }

        if ($request->filled('search')) {
            $query->where('invoice_number', 'like', '%'.$request->search.'%');
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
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
                'totalRevenue' => (clone $query)->sum('total'),
                'completedCount' => (clone $query)->where('status', 'completed')->count(),
            ];

            return SaleResource::collection($query->paginate(min(100, max(1, $request->integer('per_page')))))
                ->additional(['meta' => ['summary' => $summary]]);
        }

        return SaleResource::collection($query->get());
    }

    public function store(Request $request, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'customerId' => 'nullable|exists:customers,id',
            'locationId' => 'required|exists:locations,id',
            'items' => 'required|array|min:1',
            'items.*.productId' => 'required|exists:products,id',
            'items.*.productVariantId' => 'nullable|exists:product_variants,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unitPrice' => 'required|numeric|min:0',
            'items.*.discount' => 'numeric|min:0',
            'discount' => 'numeric|min:0',
            'tax' => 'numeric|min:0',
            'amountPaid' => 'required|numeric|min:0',
            'paymentMethod' => 'required|in:cash,card,transfer,credit',
            'notes' => 'nullable|string',
        ]);

        if (($data['paymentMethod'] ?? null) === 'credit' && empty($data['customerId'])) {
            return response()->json(['message' => 'Select a customer for a credit sale.'], 422);
        }

        return DB::transaction(function () use ($data, $request, $accountingService) {
            $subtotal = collect($data['items'])->sum(fn ($i) => ($i['unitPrice'] * $i['quantity']) - ($i['discount'] ?? 0));
            $tax = $data['tax'] ?? 0;
            $discount = $data['discount'] ?? 0;
            $total = $subtotal - $discount + $tax;
            $change = max(0, $data['amountPaid'] - $total);

            $sale = Sale::create([
                'invoice_number' => 'INV-'.strtoupper(uniqid()),
                'customer_id' => $data['customerId'] ?? null,
                'location_id' => $data['locationId'],
                'sold_by_id' => $request->user()->id,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'tax' => $tax,
                'total' => $total,
                'amount_paid' => $data['amountPaid'],
                'change' => $change,
                'payment_method' => $data['paymentMethod'],
                'status' => 'completed',
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                $variantId = $item['productVariantId'] ?? null;
                if ($variantId && ! ProductVariant::query()->where('id', $variantId)->where('product_id', $item['productId'])->exists()) {
                    abort(422, 'The selected variant does not belong to this product.');
                }
                SaleItem::create([
                    'sale_id' => $sale->id,
                    'product_id' => $item['productId'],
                    'product_variant_id' => $variantId,
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unitPrice'],
                    'discount' => $item['discount'] ?? 0,
                    'total' => ($item['unitPrice'] * $item['quantity']) - ($item['discount'] ?? 0),
                ]);

                // Deduct stock
                $stock = StockItem::where('product_id', $item['productId'])
                    ->where('product_variant_id', $variantId)
                    ->where('location_id', $data['locationId'])
                    ->first();

                if ($stock) {
                    $stock->decrement('quantity', $item['quantity']);
                }
            }

            $cashReceived = min($data['amountPaid'], $total);
            if ($cashReceived > 0) {
                CashTransaction::updateOrCreate(
                    ['source_type' => 'sale', 'source_id' => $sale->id],
                    [
                        'type' => 'sale',
                        'amount' => $cashReceived,
                        'description' => "Sale #{$sale->invoice_number}",
                        'location_id' => $data['locationId'],
                        'processed_by_id' => $request->user()->id,
                        'reference' => $sale->invoice_number,
                    ]
                );
            }

            $sale->load(['customer', 'location', 'soldBy', 'items.product', 'items.variant']);
            $accountingService->syncSale($sale, $request->user());

            return response()->json(new SaleResource($sale), 201);
        });
    }

    public function show(Sale $sale): JsonResponse
    {
        $sale->load(['customer', 'location', 'soldBy', 'items.product', 'items.variant']);

        return response()->json(new SaleResource($sale));
    }

    public function updateStatus(Request $request, Sale $sale): JsonResponse
    {
        $data = $request->validate([
            'status' => 'required|in:completed,pending,cancelled',
        ]);

        return DB::transaction(function () use ($data, $sale, $request) {
            $oldStatus = $sale->status;
            $newStatus = $data['status'];

            $sale->loadMissing(['items.product']);
            $sale->update($data);

            if ($oldStatus === 'completed' && $newStatus !== 'completed') {
                foreach ($sale->items as $item) {
                    $stock = StockItem::firstOrNew([
                        'product_id' => $item->product_id,
                        'location_id' => $sale->location_id,
                    ]);
                    $stock->quantity += $item->quantity;
                    $stock->save();
                }

                CashTransaction::query()
                    ->where('source_type', 'sale')
                    ->where('source_id', $sale->id)
                    ->delete();
            }

            if ($oldStatus !== 'completed' && $newStatus === 'completed') {
                foreach ($sale->items as $item) {
                    $stock = StockItem::where('product_id', $item->product_id)
                        ->where('location_id', $sale->location_id)
                        ->first();

                    if ($stock) {
                        $stock->decrement('quantity', $item->quantity);
                    }
                }

                $cashReceived = min($sale->amount_paid, $sale->total);
                if ($cashReceived > 0) {
                    CashTransaction::updateOrCreate(
                        ['source_type' => 'sale', 'source_id' => $sale->id],
                        [
                            'type' => 'sale',
                            'amount' => $cashReceived,
                            'description' => "Sale #{$sale->invoice_number}",
                            'location_id' => $sale->location_id,
                            'processed_by_id' => $request->user()->id,
                            'reference' => $sale->invoice_number,
                        ]
                    );
                }
            }

            app(AccountingService::class)->syncSale($sale->fresh()->load(['customer', 'location', 'soldBy', 'items.product']), $request->user());

            return response()->json(new SaleResource($sale->fresh()->load(['customer', 'location', 'soldBy', 'items.product'])));
        });
    }

    public function destroy(Request $request, Sale $sale): JsonResponse
    {
        return DB::transaction(function () use ($sale, $request) {
            // Restore stock if sale was completed
            if ($sale->status === 'completed') {
                $sale->loadMissing('items');
                foreach ($sale->items as $item) {
                    $stock = StockItem::firstOrNew([
                        'product_id' => $item->product_id,
                        'location_id' => $sale->location_id,
                    ]);
                    $stock->quantity = ($stock->quantity ?? 0) + $item->quantity;
                    $stock->save();
                }
            }

            // Delete associated cash transactions
            CashTransaction::query()
                ->where('source_type', 'sale')
                ->where('source_id', $sale->id)
                ->delete();

            // Track who deleted
            $sale->deleted_by_id = $request->user()->id;
            $sale->save();

            // Soft delete the sale (observer will handle journal reversal)
            $sale->delete();

            return response()->json(null, 204);
        });
    }
}
