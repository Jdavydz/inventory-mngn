<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\StockItemResource;
use App\Models\StockItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class StockController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = StockItem::with(['product', 'location']);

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

        return StockItemResource::collection($query->get());
    }

    public function update(Request $request, StockItem $stockItem): JsonResponse
    {
        $data = $request->validate([
            'quantity' => 'sometimes|integer|min:0',
            'reserved_quantity' => 'sometimes|integer|min:0',
            'batch_number' => 'nullable|string|max:100',
            'expiry_date' => 'nullable|date',
        ]);

        $stockItem->update($data);
        $stockItem->load(['product', 'location']);

        return response()->json(new StockItemResource($stockItem));
    }
}
