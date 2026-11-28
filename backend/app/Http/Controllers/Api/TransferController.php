<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\StockTransferResource;
use App\Models\StockItem;
use App\Models\StockTransfer;
use App\Models\TransferItem;
use App\Models\TransferItemBatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class TransferController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = StockTransfer::with(['fromLocation', 'toLocation', 'requestedBy', 'approvedBy', 'items.product']);
        if (! $request->user()->hasFullAccess()) {
            $query->where(function ($q) use ($request) {
                $q->where('from_location_id', $request->user()->location_id)
                    ->orWhere('to_location_id', $request->user()->location_id);
            });
        }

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

        $query->latest('requested_at');
        if ($request->filled('per_page')) {
            $summary = [];
            foreach ((clone $query)->selectRaw('status, COUNT(*) as row_count')->groupBy('status')->pluck('row_count', 'status') as $status => $count) {
                $summary[$status.'Count'] = (int) $count;
            }

            return StockTransferResource::collection($query->paginate(min(100, max(1, $request->integer('per_page')))))
                ->additional(['meta' => ['summary' => $summary]]);
        }

        return StockTransferResource::collection($query->get());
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

        $validTransitions = [
            'pending' => ['approved', 'cancelled'],
            'approved' => ['dispatched', 'cancelled'],
            'dispatched' => ['received'],
            'received' => [],
            'cancelled' => [],
        ];
        if (! in_array($data['status'], $validTransitions[$transfer->status] ?? [], true)) {
            return response()->json(['message' => 'This transfer cannot move from its current status.'], 422);
        }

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
                    $quantityToDispatch = (int) ($item->approved_quantity ?? $item->requested_quantity);
                    $stockLots = StockItem::where('product_id', $item->product_id)
                        ->where('location_id', $transfer->from_location_id)
                        ->where('quantity', '>', 0)
                        ->orderByRaw('CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END')
                        ->orderBy('expiry_date')
                        ->lockForUpdate()
                        ->get();
                    $available = $stockLots->sum(fn (StockItem $stock) => max(0, (int) $stock->quantity - (int) $stock->reserved_quantity));
                    if ($available < $quantityToDispatch) {
                        abort(422, 'Insufficient available stock to dispatch this transfer.');
                    }

                    $remaining = $quantityToDispatch;
                    foreach ($stockLots as $stock) {
                        $lotAvailable = max(0, (int) $stock->quantity - (int) $stock->reserved_quantity);
                        $allocated = min($remaining, $lotAvailable);
                        if ($allocated <= 0) {
                            continue;
                        }
                        $stock->decrement('quantity', $allocated);
                        TransferItemBatch::create([
                            'transfer_item_id' => $item->id,
                            'source_stock_item_id' => $stock->id,
                            'quantity' => $allocated,
                        ]);
                        $remaining -= $allocated;
                        if ($remaining === 0) {
                            break;
                        }
                    }
                    $item->update(['dispatched_quantity' => $quantityToDispatch]);
                }
            }

            if ($data['status'] === 'received') {
                foreach ($transfer->items as $item) {
                    $receivedQty = (int) ($item->dispatched_quantity ?? $item->requested_quantity);
                    $item->update(['received_quantity' => $receivedQty]);
                    foreach ($item->batches()->with('sourceStockItem')->get() as $batch) {
                        $sourceLot = $batch->sourceStockItem;
                        $toStock = StockItem::firstOrNew([
                            'product_id' => $item->product_id,
                            'location_id' => $transfer->to_location_id,
                            'batch_number' => $sourceLot->batch_number,
                            'expiry_date' => $sourceLot->expiry_date,
                        ]);
                        $toStock->expiry_date = $sourceLot->expiry_date;
                        $toStock->quantity = (int) $toStock->quantity + (int) $batch->quantity;
                        $toStock->save();
                    }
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
                        foreach ($item->batches()->with('sourceStockItem')->get() as $batch) {
                            $sourceLot = $batch->sourceStockItem;
                            $toStock = StockItem::where('product_id', $item->product_id)
                                ->where('location_id', $transfer->to_location_id)
                                ->where('batch_number', $sourceLot->batch_number)
                                ->where('expiry_date', $sourceLot->expiry_date)
                                ->first();
                            if ($toStock) {
                                $toStock->decrement('quantity', $batch->quantity);
                            }
                        }
                    }

                    // If dispatched, restore to source
                    if (($transfer->status === 'dispatched' || $transfer->status === 'received') && $item->dispatched_quantity) {
                        foreach ($item->batches as $batch) {
                            $fromStock = StockItem::find($batch->source_stock_item_id);
                            if ($fromStock) {
                                $fromStock->increment('quantity', $batch->quantity);
                            }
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
