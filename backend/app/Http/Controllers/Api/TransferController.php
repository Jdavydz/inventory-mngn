<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\StockTransferResource;
use App\Models\StockItem;
use App\Models\StockTransfer;
use App\Models\TransferItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class TransferController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = StockTransfer::with(['fromLocation', 'toLocation', 'requestedBy', 'approvedBy', 'items.product']);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where('transfer_number', 'like', "%{$search}%");
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('location_id')) {
            $query->where(function ($q) use ($request) {
                $q->where('from_location_id', $request->location_id)
                  ->orWhere('to_location_id', $request->location_id);
            });
        }

        if ($request->filled('from_date')) {
            $query->whereDate('requested_at', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('requested_at', '<=', $request->to_date);
        }

        return StockTransferResource::collection($query->latest('requested_at')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'fromLocationId' => 'required|exists:locations,id',
            'toLocationId' => 'required|exists:locations,id|different:fromLocationId',
            'items' => 'required|array|min:1',
            'items.*.productId' => 'required|exists:products,id',
            'items.*.requestedQuantity' => 'required|integer|min:1',
            'notes' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $request) {
            $transfer = StockTransfer::create([
                'transfer_number' => 'TRF-'.strtoupper(uniqid()),
                'from_location_id' => $data['fromLocationId'],
                'to_location_id' => $data['toLocationId'],
                'requested_by_id' => $request->user()->id,
                'status' => 'pending',
                'notes' => $data['notes'] ?? null,
                'requested_at' => now(),
            ]);

            foreach ($data['items'] as $item) {
                TransferItem::create([
                    'stock_transfer_id' => $transfer->id,
                    'product_id' => $item['productId'],
                    'requested_quantity' => $item['requestedQuantity'],
                ]);
            }

            $transfer->load(['fromLocation', 'toLocation', 'requestedBy', 'items.product']);

            return response()->json(new StockTransferResource($transfer), 201);
        });
    }

    public function show(StockTransfer $transfer): JsonResponse
    {
        $transfer->load(['fromLocation', 'toLocation', 'requestedBy', 'approvedBy', 'items.product']);

        return response()->json(new StockTransferResource($transfer));
    }

    public function updateStatus(Request $request, StockTransfer $transfer): JsonResponse
    {
        $data = $request->validate([
            'status' => 'required|in:approved,dispatched,received,cancelled',
        ]);

        return DB::transaction(function () use ($data, $transfer, $request) {
            $update = ['status' => $data['status']];

            if ($data['status'] === 'approved') {
                $update['approved_by_id'] = $request->user()->id;
                foreach ($transfer->items as $item) {
                    $item->update(['approved_quantity' => $item->requested_quantity]);
                }
            }

            if ($data['status'] === 'dispatched') {
                foreach ($transfer->items as $item) {
                    $item->update(['dispatched_quantity' => $item->approved_quantity ?? $item->requested_quantity]);
                    // Deduct from source
                    $fromStock = StockItem::where('product_id', $item->product_id)
                        ->where('location_id', $transfer->from_location_id)
                        ->first();
                    if ($fromStock) {
                        $fromStock->decrement('quantity', $item->dispatched_quantity);
                    }
                }
            }

            if ($data['status'] === 'received') {
                foreach ($transfer->items as $item) {
                    $receivedQty = $item->dispatched_quantity ?? $item->requested_quantity;
                    $item->update(['received_quantity' => $receivedQty]);
                    // Add to destination
                    $toStock = StockItem::firstOrNew([
                        'product_id' => $item->product_id,
                        'location_id' => $transfer->to_location_id,
                        'batch_number' => null,
                    ]);
                    $toStock->quantity += $receivedQty;
                    $toStock->save();
                }
            }

            $transfer->update($update);
            $transfer->load(['fromLocation', 'toLocation', 'requestedBy', 'approvedBy', 'items.product']);

            return response()->json(new StockTransferResource($transfer));
        });
    }

    public function destroy(Request $request, StockTransfer $transfer): JsonResponse
    {
        return DB::transaction(function () use ($transfer, $request) {
            // If transfer was dispatched or received, reverse stock movements
            if ($transfer->status === 'dispatched' || $transfer->status === 'received') {
                foreach ($transfer->items as $item) {
                    // If received, remove from destination
                    if ($transfer->status === 'received' && $item->received_quantity) {
                        $toStock = StockItem::where('product_id', $item->product_id)
                            ->where('location_id', $transfer->to_location_id)
                            ->first();
                        if ($toStock) {
                            $toStock->decrement('quantity', $item->received_quantity);
                        }
                    }

                    // If dispatched, restore to source
                    if (($transfer->status === 'dispatched' || $transfer->status === 'received') && $item->dispatched_quantity) {
                        $fromStock = StockItem::where('product_id', $item->product_id)
                            ->where('location_id', $transfer->from_location_id)
                            ->first();
                        if ($fromStock) {
                            $fromStock->increment('quantity', $item->dispatched_quantity);
                        }
                    }
                }
            }

            // Set deleted_by_id before soft delete
            $transfer->deleted_by_id = $request->user()->id;
            $transfer->save();

            // Soft delete (observer will handle journal reversal)
            $transfer->delete();

            return response()->json(null, 204);
        });
    }
}
