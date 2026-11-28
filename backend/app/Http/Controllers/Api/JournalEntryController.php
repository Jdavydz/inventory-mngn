<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\JournalEntryResource;
use App\Models\JournalEntry;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class JournalEntryController extends Controller
{
    public function index(Request $request, AccountingService $accountingService): AnonymousResourceCollection
    {
        $accountingService->ensureDefaultAccounts();

        $query = JournalEntry::query()->with(['createdBy', 'lines.account'])->latest('entry_date');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($builder) use ($search) {
                $builder
                    ->where('entry_number', 'like', "%{$search}%")
                    ->orWhere('reference', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($request->filled('from_date')) {
            $query->whereDate('entry_date', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('entry_date', '<=', $request->to_date);
        }

        if ($request->filled('source_type')) {
            $query->where('source_type', $request->source_type);
        }

        return $this->resourceCollection($request, $query, JournalEntryResource::class);
    }

    public function store(Request $request, AccountingService $accountingService): JsonResponse
    {
        $data = $this->validateRequest($request);
        $entry = $accountingService->createManualEntry($data + ['sourceType' => 'manual'], $request->user());

        return response()->json(new JournalEntryResource($entry), 201);
    }

    public function update(Request $request, JournalEntry $journalEntry, AccountingService $accountingService): JsonResponse
    {
        $data = $this->validateRequest($request);
        $entry = $accountingService->updateManualEntry($journalEntry, $data + ['sourceType' => 'manual'], $request->user());

        return response()->json(new JournalEntryResource($entry));
    }

    private function validateRequest(Request $request): array
    {
        return $request->validate([
            'entryDate' => 'required|date',
            'reference' => 'nullable|string|max:100',
            'description' => 'required|string|max:500',
            'lines' => 'required|array|min:2',
            'lines.*.accountId' => 'required|exists:accounts,id',
            'lines.*.locationId' => 'nullable|exists:locations,id',
            'lines.*.partyType' => 'nullable|in:customer,supplier',
            'lines.*.partyId' => 'nullable|integer',
            'lines.*.description' => 'nullable|string|max:255',
            'lines.*.debit' => 'required|numeric|min:0',
            'lines.*.credit' => 'required|numeric|min:0',
        ]);
    }
}
