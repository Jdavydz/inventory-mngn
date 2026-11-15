<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DebitNote;
use App\Models\DebitNoteItem;
use App\Services\AccountingService;
use App\Services\ApprovalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DebitNoteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = DebitNote::query()
            ->with(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']);

        if ($request->filled('supplier_id')) {
            $query->where('supplier_id', $request->input('supplier_id'));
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

        $debitNotes = $query->orderBy('issue_date', 'desc')->get();

        return response()->json($debitNotes);
    }

    public function store(Request $request, ApprovalService $approvalService): JsonResponse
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
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|integer|min:0',
            'items.*.unit_cost' => 'required|numeric|min:0',
        ]);

        $debitNote = DB::transaction(function () use ($validated, $request, $approvalService) {
            $subtotal = 0;
            $items = [];

            foreach ($validated['items'] as $itemData) {
                $itemTotal = $itemData['quantity'] * $itemData['unit_cost'];
                $subtotal += $itemTotal;

                $items[] = [
                    'product_id' => $itemData['product_id'] ?? null,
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
                'debit_note_number' => 'DN-' . time() . '-' . rand(1000, 9999),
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
            }

            return $debitNote->load(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']);
        });

        return response()->json($debitNote, 201);
    }

    public function approve(int $id, Request $request, AccountingService $accountingService): JsonResponse
    {
        $debitNote = DebitNote::findOrFail($id);

        if ($debitNote->status !== 'pending_approval') {
            return response()->json(['message' => 'Debit note is not pending approval'], 422);
        }

        DB::transaction(function () use ($debitNote, $request, $accountingService) {
            $debitNote->update(['status' => 'approved']);

            // Post journal entry: DR A/P, CR Inventory/Purchase Returns
            $accountingService->syncDebitNote($debitNote, $request->user());
        });

        return response()->json($debitNote->load(['supplier', 'purchase', 'location', 'issuedBy', 'items.product']));
    }

    public function reject(int $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        $debitNote = DebitNote::findOrFail($id);

        if ($debitNote->status !== 'pending_approval') {
            return response()->json(['message' => 'Debit note is not pending approval'], 422);
        }

        $debitNote->update(['status' => 'rejected']);

        return response()->json($debitNote);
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
}
