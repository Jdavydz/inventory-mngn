<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\StockItemResource;
use App\Models\StockAdjustment;
use App\Models\StockItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class StockController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = StockItem::with(['product', 'location']);
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        }

        if ($request->filled('location_id')) {
            $query->where('location_id', $request->location_id);
        }

        if ($request->filled('product_id')) {
            $query->where('product_id', $request->product_id);
        }

        if ($request->filled('low_stock')) {
            $query->whereHas('product', function ($q) {
                $q->whereRaw('stock_items.quantity <= products.reorder_level');
            });
        }

        return $this->resourceCollection($request, $query, StockItemResource::class);
    }

    public function update(Request $request, StockItem $stockItem): JsonResponse
    {
        $data = $request->validate([
            'quantity' => 'sometimes|integer|min:0',
            'reserved_quantity' => 'sometimes|integer|min:0',
            'batch_number' => 'nullable|string|max:100',
            'expiry_date' => 'nullable|date',
            'serial_number' => 'nullable|string|max:150',
            'warranty_until' => 'nullable|date',
            'reason' => 'required_with:quantity|string|max:500',
        ]);

        DB::transaction(function () use ($data, $stockItem, $request) {
            $stockItem->refresh();
            $before = (int) $stockItem->quantity;
            $stockItem->update(collect($data)->except('reason')->all());
            if (array_key_exists('quantity', $data) && $before !== (int) $data['quantity']) {
                StockAdjustment::create([
                    'stock_item_id' => $stockItem->id,
                    'product_id' => $stockItem->product_id,
                    'location_id' => $stockItem->location_id,
                    'adjusted_by_id' => $request->user()->id,
                    'quantity_before' => $before,
                    'quantity_after' => (int) $data['quantity'],
                    'quantity_delta' => (int) $data['quantity'] - $before,
                    'reason' => $data['reason'],
                ]);
            }
        });
        $stockItem->load(['product', 'location']);

        return response()->json(new StockItemResource($stockItem));
    }

    public function adjustments(Request $request): JsonResponse
    {
        $query = StockAdjustment::with(['product', 'location', 'adjustedBy'])->latest();
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        } elseif ($request->filled('location_id')) {
            $query->where('location_id', $request->integer('location_id'));
        }

        $transform = fn (StockAdjustment $adjustment) => [
            'id' => $adjustment->id,
            'productId' => $adjustment->product_id,
            'productName' => $adjustment->product->name,
            'locationId' => $adjustment->location_id,
            'locationName' => $adjustment->location->name,
            'quantityBefore' => $adjustment->quantity_before,
            'quantityAfter' => $adjustment->quantity_after,
            'quantityDelta' => $adjustment->quantity_delta,
            'reason' => $adjustment->reason,
            'date' => $adjustment->created_at,
            'adjustedBy' => $adjustment->adjustedBy->name,
        ];

        if ($request->filled('per_page')) {
            $paginator = $query->paginate(min(100, max(1, $request->integer('per_page'))));

            return response()->json([
                'data' => $paginator->getCollection()->map($transform)->values(),
                'meta' => [
                    'current_page' => $paginator->currentPage(),
                    'from' => $paginator->firstItem(),
                    'last_page' => $paginator->lastPage(),
                    'per_page' => $paginator->perPage(),
                    'to' => $paginator->lastItem(),
                    'total' => $paginator->total(),
                ],
                'links' => [
                    'first' => $paginator->url(1),
                    'last' => $paginator->url($paginator->lastPage()),
                    'prev' => $paginator->previousPageUrl(),
                    'next' => $paginator->nextPageUrl(),
                ],
            ]);
        }

        return response()->json($query->limit(500)->get()->map($transform));
    }
}
