<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CreditNote;
use App\Models\CreditNoteItem;
use App\Models\Sale;
use App\Services\AccountingService;
use App\Services\ApprovalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CreditNoteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = CreditNote::query()
            ->with(['customer', 'sale', 'location', 'issuedBy', 'items.product']);

        if ($request->filled('customer_id')) {
            $query->where('customer_id', $request->input('customer_id'));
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

        $creditNotes = $query->orderBy('issue_date', 'desc')->get();

        return response()->json($creditNotes);
    }

    public function store(Request $request, ApprovalService $approvalService): JsonResponse
    {
        $validated = $request->validate([
            'sale_id' => 'nullable|exists:sales,id',
            'customer_id' => 'required|exists:customers,id',
            'location_id' => 'required|exists:locations,id',
            'issue_date' => 'required|date',
            'reason' => 'required|in:return,discount,error_correction,other',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'nullable|exists:products,id',
            'items.*.description' => 'required|string',
            'items.*.quantity' => 'required|integer|min:0',
            'items.*.unit_price' => 'required|numeric|min:0',
            'items.*.discount' => 'nullable|numeric|min:0',
        ]);

        $creditNote = DB::transaction(function () use ($validated, $request, $approvalService) {
            $subtotal = 0;
            $items = [];

            foreach ($validated['items'] as $itemData) {
                $itemDiscount = $itemData['discount'] ?? 0;
                $itemTotal = ($itemData['quantity'] * $itemData['unit_price']) - $itemDiscount;
                $subtotal += $itemTotal;

                $items[] = [
                    'product_id' => $itemData['product_id'] ?? null,
                    'description' => $itemData['description'],
                    'quantity' => $itemData['quantity'],
                    'unit_price' => $itemData['unit_price'],
                    'discount' => $itemDiscount,
                    'total' => $itemTotal,
                ];
            }

            // For now, no tax calculation - can be enhanced
            $tax = 0;
            $total = $subtotal + $tax;

            $creditNote = CreditNote::create([
                'credit_note_number' => 'CN-' . time() . '-' . rand(1000, 9999),
                'sale_id' => $validated['sale_id'] ?? null,
                'customer_id' => $validated['customer_id'],
                'location_id' => $validated['location_id'],
                'issued_by_id' => $request->user()->id,
                'issue_date' => $validated['issue_date'],
                'subtotal' => $subtotal,
                'tax' => $tax,
                'total' => $total,
                'reason' => $validated['reason'],
                'notes' => $validated['notes'] ?? null,
                'status' => $approvalService->requiresApproval('credit_note') ? 'pending_approval' : 'approved',
            ]);

            foreach ($items as $item) {
                $creditNote->items()->create($item);
            }

            if ($creditNote->status === 'pending_approval') {
                $approvalService->submitForApproval('credit_note', $creditNote->id, $request->user());
            }

            return $creditNote->load(['customer', 'sale', 'location', 'issuedBy', 'items.product']);
        });

        return response()->json($creditNote, 201);
    }

    public function approve(int $id, Request $request, AccountingService $accountingService): JsonResponse
    {
        $creditNote = CreditNote::findOrFail($id);

        if ($creditNote->status !== 'pending_approval') {
            return response()->json(['message' => 'Credit note is not pending approval'], 422);
        }

        DB::transaction(function () use ($creditNote, $request, $accountingService) {
            $creditNote->update(['status' => 'approved']);

            // Post journal entry: DR Revenue/Sales Returns, CR A/R or Cash
            $accountingService->syncCreditNote($creditNote, $request->user());
        });

        return response()->json($creditNote->load(['customer', 'sale', 'location', 'issuedBy', 'items.product']));
    }

    public function reject(int $id, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        $creditNote = CreditNote::findOrFail($id);

        if ($creditNote->status !== 'pending_approval') {
            return response()->json(['message' => 'Credit note is not pending approval'], 422);
        }

        $creditNote->update(['status' => 'rejected']);

        return response()->json($creditNote);
    }

    public function destroy(Request $request, CreditNote $creditNote): JsonResponse
    {
        return DB::transaction(function () use ($creditNote, $request) {
            // Set deleted_by_id before soft delete
            $creditNote->deleted_by_id = $request->user()->id;
            $creditNote->save();

            // Soft delete (observer will handle journal reversal if approved)
            $creditNote->delete();

            return response()->json(null, 204);
        });
    }
}
