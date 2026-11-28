<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CreditNote;
use App\Models\DebitNote;
use App\Models\DocumentApproval;
use App\Models\JournalEntry;
use App\Services\AccountingService;
use App\Services\ApprovalService;
use App\Services\PosReturnService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ApprovalController extends Controller
{
    public function pending(Request $request): JsonResponse
    {
        $query = DocumentApproval::query()
            ->with(['submittedBy'])
            ->where('status', 'pending');

        if ($request->filled('document_type')) {
            $query->where('document_type', $request->input('document_type'));
        }

        $paginated = $request->filled('per_page');
        $approvals = $paginated
            ? $query->orderBy('submitted_at', 'desc')->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->orderBy('submitted_at', 'desc')->get();

        // Load the actual documents
        $approvalsForDocuments = $paginated ? $approvals->getCollection() : $approvals;
        $approvalsForDocuments->each(function ($approval) {
            $approval->document = $this->loadDocument($approval->document_type, $approval->document_id);
        });

        return response()->json($approvals);
    }

    public function history(Request $request): JsonResponse
    {
        $query = DocumentApproval::query()
            ->with(['submittedBy', 'approvedBy', 'rejectedBy'])
            ->whereIn('status', ['approved', 'rejected']);

        if ($request->filled('document_type')) {
            $query->where('document_type', $request->input('document_type'));
        }

        $approvals = $request->filled('per_page')
            ? $query->orderBy('updated_at', 'desc')->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->orderBy('updated_at', 'desc')->limit(100)->get();

        return response()->json($approvals);
    }

    public function approve(int $id, Request $request, ApprovalService $approvalService, AccountingService $accountingService, PosReturnService $posReturnService): JsonResponse
    {
        try {
            if (! $approvalService->canApprove($request->user(), 'any')) {
                return response()->json(['message' => 'You do not have permission to approve documents'], 403);
            }

            $approval = DB::transaction(function () use ($id, $request, $approvalService, $accountingService, $posReturnService) {
                $approval = $approvalService->approve($id, $request->user());

                // Update the actual document status and post journal if needed
                $this->updateDocumentAfterApproval($approval, $request->user(), $accountingService, $posReturnService);

                return $approval->load(['submittedBy', 'approvedBy']);
            });

            return response()->json($approval);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function reject(int $id, Request $request, ApprovalService $approvalService): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string',
        ]);

        try {
            if (! $approvalService->canApprove($request->user(), 'any')) {
                return response()->json(['message' => 'You do not have permission to reject documents'], 403);
            }

            $approval = DB::transaction(function () use ($id, $request, $validated, $approvalService) {
                $approval = $approvalService->reject($id, $request->user(), $validated['reason']);

                // Update the actual document status
                $this->updateDocumentAfterRejection($approval);

                return $approval->load(['submittedBy', 'rejectedBy']);
            });

            return response()->json($approval);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    private function loadDocument(string $type, int $id)
    {
        return match ($type) {
            'journal_entry' => JournalEntry::with(['createdBy', 'lines.account'])->find($id),
            'credit_note' => CreditNote::with(['customer', 'sale', 'items.product'])->find($id),
            'debit_note' => DebitNote::with(['supplier', 'purchase', 'items.product'])->find($id),
            default => null,
        };
    }

    private function updateDocumentAfterApproval(DocumentApproval $approval, $user, AccountingService $accountingService, PosReturnService $posReturnService): void
    {
        match ($approval->document_type) {
            'journal_entry' => $this->approveJournalEntry($approval->document_id, $user),
            'credit_note' => $this->approveCreditNote($approval->document_id, $user, $accountingService, $posReturnService),
            'debit_note' => $this->approveDebitNote($approval->document_id, $user, $accountingService),
            default => null,
        };
    }

    private function updateDocumentAfterRejection(DocumentApproval $approval): void
    {
        match ($approval->document_type) {
            'journal_entry' => JournalEntry::where('id', $approval->document_id)->update(['status' => 'rejected']),
            'credit_note' => CreditNote::where('id', $approval->document_id)->update(['status' => 'rejected']),
            'debit_note' => DebitNote::where('id', $approval->document_id)->update(['status' => 'rejected']),
            default => null,
        };
    }

    private function approveJournalEntry(int $id, $user): void
    {
        JournalEntry::where('id', $id)->update([
            'status' => 'posted',
            'approved_by_id' => $user->id,
            'approved_at' => now(),
        ]);
    }

    private function approveCreditNote(int $id, $user, AccountingService $accountingService, PosReturnService $posReturnService): void
    {
        $creditNote = CreditNote::with('items')->findOrFail($id);
        $creditNote->update(['status' => 'approved']);
        $posReturnService->fulfill($creditNote, $user, $accountingService);
    }

    private function approveDebitNote(int $id, $user, AccountingService $accountingService): void
    {
        $debitNote = DebitNote::findOrFail($id);
        $debitNote->update(['status' => 'approved']);
        $accountingService->syncDebitNote($debitNote, $user);
    }
}
