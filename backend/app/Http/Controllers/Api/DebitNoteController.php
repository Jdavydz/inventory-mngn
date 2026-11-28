<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DebitNoteResource;
use App\Models\DebitNote;
use App\Models\DebitNoteItem;
use App\Models\DocumentApproval;
use App\Models\PurchaseItem;
use App\Models\StockItem;
use App\Models\User;
use App\Services\AccountingService;
use App\Services\ApprovalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class DebitNoteController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = DebitNote::query()
            ->with(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']);

        if ($request->filled('supplier_id')) {
            $query->where('supplier_id', $request->input('supplier_id'));
        }
        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(fn ($notes) => $notes->where('debit_note_number', 'like', "%{$search}%")
                ->orWhereHas('supplier', fn ($supplier) => $supplier->where('name', 'like', "%{$search}%")));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('from_date')) {
            $query->where('issue_date', '>=', $request->input('from_date'));
        }

        if ($request->filled('to_date')) {
            $query->where('issue_date', '<=', $request->input('to_date'));
        }

        $query->orderBy('issue_date', 'desc');

        return DebitNoteResource::collection($request->filled('per_page')
            ? $query->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->get());
    }

    public function store(Request $request, ApprovalService $approvalService, AccountingService $accountingService): JsonResponse
    {
        $validated = $request->validate([
            'purchase_id' => 'nullable|exists:purchases,id',
            'supplier_id' => 'required|exists:suppliers,id',
            'location_id' => 'required|exists:locations,id',
            'issue_date' => 'required|date',
            'reason' => 'required|in:return,quality_issue,error_correction,other',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'nullable|exists:products,id',
            'items.*.purchase_item_id' => 'nullable|exists:purchase_items,id',
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|integer|min:0',
            'items.*.unit_cost' => 'required|numeric|min:0',
        ]);

        if (($validated['reason'] ?? null) === 'return' && empty($validated['purchase_id'])) {
            return response()->json(['message' => 'Select the original purchase for an inventory return.'], 422);
        }

        $debitNote = DB::transaction(function () use ($validated, $request, $approvalService, $accountingService) {
            $subtotal = 0;
            $items = [];

            foreach ($validated['items'] as $itemData) {
                $purchaseItemId = $itemData['purchase_item_id'] ?? null;
                if (($validated['reason'] ?? null) === 'return') {
                    $purchaseItem = PurchaseItem::query()->with('purchase')->whereKey($purchaseItemId)->lockForUpdate()->first();
                    if (! $purchaseItem || (int) $purchaseItem->purchase_id !== (int) $validated['purchase_id']
                        || (int) $purchaseItem->product_id !== (int) ($itemData['product_id'] ?? 0)) {
                        abort(422, 'Each returned product must match an item on the selected purchase.');
                    }
                    $previouslyReturned = DebitNoteItem::query()
                        ->where('purchase_item_id', $purchaseItem->id)
                        ->whereHas('debitNote', fn ($query) => $query->whereIn('status', ['pending_approval', 'approved']))
                        ->sum('quantity');
                    if ((int) $itemData['quantity'] > (int) $purchaseItem->received_quantity - (int) $previouslyReturned) {
                        abort(422, 'Return quantity exceeds the quantity received from this purchase.');
                    }
                }
                $itemTotal = $itemData['quantity'] * $itemData['unit_cost'];
                $subtotal += $itemTotal;

                $items[] = [
                    'product_id' => $itemData['product_id'] ?? null,
                    'purchase_item_id' => $purchaseItemId,
                    'description' => $itemData['description'],
                    'quantity' => $itemData['quantity'],
                    'unit_cost' => $itemData['unit_cost'],
                    'total' => $itemTotal,
                ];
            }

            // For now, no tax calculation
            $tax = 0;
            $total = $subtotal + $tax;

            $debitNote = DebitNote::create([
                'debit_note_number' => 'DN-'.time().'-'.rand(1000, 9999),
                'purchase_id' => $validated['purchase_id'] ?? null,
                'supplier_id' => $validated['supplier_id'],
                'location_id' => $validated['location_id'],
                'issued_by_id' => $request->user()->id,
                'issue_date' => $validated['issue_date'],
                'subtotal' => $subtotal,
                'tax' => $tax,
                'total' => $total,
                'reason' => $validated['reason'],
                'notes' => $validated['notes'] ?? null,
                'status' => $approvalService->requiresApproval('debit_note') ? 'pending_approval' : 'approved',
            ]);

            foreach ($items as $item) {
                $debitNote->items()->create($item);
            }

            if ($debitNote->status === 'pending_approval') {
                $approvalService->submitForApproval('debit_note', $debitNote->id, $request->user());
            } else {
                $this->fulfillApprovedNote($debitNote->load('items.purchaseItem'), $request->user(), $accountingService);
            }

            return $debitNote->load(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']);
        });

        return response()->json($debitNote, 201);
    }

    public function approve(int $id, Request $request, ApprovalService $approvalService, AccountingService $accountingService): JsonResponse
    {
        $debitNote = DebitNote::findOrFail($id);

        if (! in_array($request->user()->role, ['super_admin', 'administrator'], true)) {
            return response()->json(['message' => 'Administrator access is required to approve debit notes.'], 403);
        }

        if ($debitNote->status !== 'pending_approval') {
            return response()->json(['message' => 'Debit note is not pending approval'], 422);
        }

        DB::transaction(function () use ($debitNote, $request, $approvalService, $accountingService) {
            $debitNote->update(['status' => 'approved']);
            $approval = DocumentApproval::where('document_type', 'debit_note')->where('document_id', $debitNote->id)->where('status', 'pending')->first();
            if ($approval) {
                $approvalService->approve($approval->id, $request->user());
            }

            $this->fulfillApprovedNote($debitNote->load('items.purchaseItem'), $request->user(), $accountingService);
        });

        return response()->json($debitNote->load(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']));
    }

    public function reject(int $id, Request $request, ApprovalService $approvalService): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        $debitNote = DebitNote::findOrFail($id);

        if ($debitNote->status !== 'pending_approval') {
            return response()->json(['message' => 'Debit note is not pending approval'], 422);
        }

        $debitNote->update(['status' => 'rejected']);
        $approval = DocumentApproval::where('document_type', 'debit_note')->where('document_id', $debitNote->id)->where('status', 'pending')->first();
        if ($approval) {
            $approvalService->reject($approval->id, $request->user(), $validated['reason']);
        }

        return response()->json($debitNote->load(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']));
    }

    public function destroy(Request $request, DebitNote $debitNote): JsonResponse
    {
        return DB::transaction(function () use ($debitNote, $request) {
            // Set deleted_by_id before soft delete
            $debitNote->deleted_by_id = $request->user()->id;
            $debitNote->save();

            // Soft delete (observer will handle journal reversal if approved)
            $debitNote->delete();

            return response()->json(null, 204);
        });
    }

    private function fulfillApprovedNote(DebitNote $debitNote, User $user, AccountingService $accountingService): void
    {
        foreach ($debitNote->items as $item) {
            if (! $item->purchase_item_id || ! $item->purchaseItem) {
                continue;
            }

            $purchaseItem = $item->purchaseItem;
            $stock = StockItem::query()
                ->where('product_id', $purchaseItem->product_id)
                ->where('location_id', $debitNote->location_id)
                ->where('batch_number', $purchaseItem->batch_number)
                ->where('expiry_date', $purchaseItem->expiry_date)
                ->lockForUpdate()
                ->first();
            if (! $stock || (int) $stock->quantity - (int) $stock->reserved_quantity < (int) $item->quantity) {
                abort(422, 'Cannot approve this supplier return because the stock is unavailable.');
            }
            $stock->decrement('quantity', $item->quantity);
        }

        $accountingService->syncDebitNote($debitNote, $user);
    }
}
