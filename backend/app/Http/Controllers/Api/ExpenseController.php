<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ExpenseResource;
use App\Models\CashTransaction;
use App\Models\Expense;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ExpenseController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Expense::with(['location', 'approvedBy']);
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where('description', 'like', "%{$search}%");
        }

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        if ($request->filled('location_id')) {
            $query->where('location_id', $request->location_id);
        }

        if ($request->filled('from_date')) {
            $query->whereDate('date', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('date', '<=', $request->to_date);
        }

        $query->latest('date');
        if ($request->filled('per_page')) {
            $summary = ['totalAmount' => (float) (clone $query)->sum('amount')];
            foreach ((clone $query)->selectRaw('category, COUNT(*) as row_count, SUM(amount) as total_amount')->groupBy('category')->get() as $group) {
                $key = str_replace('-', '_', $group->category);
                $summary['category_'.$key] = (int) $group->row_count;
                $summary['categoryTotal_'.$key] = (float) $group->total_amount;
            }

            return ExpenseResource::collection($query->paginate(min(100, max(1, $request->integer('per_page')))))
                ->additional(['meta' => ['summary' => $summary]]);
        }

        return ExpenseResource::collection($query->get());
    }

    public function store(Request $request, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'category' => 'required|in:salaries,logistics,utilities,rent,maintenance,marketing,miscellaneous',
            'amount' => 'required|numeric|min:0',
            'description' => 'required|string|max:500',
            'locationId' => 'required|exists:locations,id',
            'date' => 'required|date',
            'receipt' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $request, $accountingService) {
            $expense = Expense::create([
                'category' => $data['category'],
                'amount' => $data['amount'],
                'description' => $data['description'],
                'location_id' => $data['locationId'],
                'date' => $data['date'],
                'approved_by_id' => $request->user()->id,
                'receipt' => $data['receipt'] ?? null,
            ]);

            CashTransaction::updateOrCreate(
                ['source_type' => 'expense', 'source_id' => $expense->id],
                [
                    'type' => 'expense',
                    'amount' => $expense->amount,
                    'description' => $expense->description,
                    'location_id' => $expense->location_id,
                    'processed_by_id' => $request->user()->id,
                    'reference' => 'EXP-'.$expense->id,
                ]
            );

            $accountingService->syncExpense($expense, $request->user());
            $expense->load(['location', 'approvedBy']);

            return response()->json(new ExpenseResource($expense), 201);
        });
    }

    public function show(Expense $expense): JsonResponse
    {
        $expense->load(['location', 'approvedBy']);

        return response()->json(new ExpenseResource($expense));
    }

    public function update(Request $request, Expense $expense, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'category' => 'sometimes|in:salaries,logistics,utilities,rent,maintenance,marketing,miscellaneous',
            'amount' => 'sometimes|numeric|min:0',
            'description' => 'sometimes|string|max:500',
            'locationId' => 'sometimes|exists:locations,id',
            'date' => 'sometimes|date',
            'receipt' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($data, $expense, $request, $accountingService) {
            $expense->update([
                'category' => $data['category'] ?? $expense->category,
                'amount' => $data['amount'] ?? $expense->amount,
                'description' => $data['description'] ?? $expense->description,
                'location_id' => $data['locationId'] ?? $expense->location_id,
                'date' => $data['date'] ?? $expense->date,
                'receipt' => array_key_exists('receipt', $data) ? $data['receipt'] : $expense->receipt,
            ]);

            CashTransaction::updateOrCreate(
                ['source_type' => 'expense', 'source_id' => $expense->id],
                [
                    'type' => 'expense',
                    'amount' => $expense->amount,
                    'description' => $expense->description,
                    'location_id' => $expense->location_id,
                    'processed_by_id' => $request->user()->id,
                    'reference' => 'EXP-'.$expense->id,
                ]
            );

            $accountingService->syncExpense($expense->fresh(), $request->user());
            $expense->load(['location', 'approvedBy']);

            return response()->json(new ExpenseResource($expense));
        });
    }

    public function destroy(Expense $expense, AccountingService $accountingService): JsonResponse
    {
        DB::transaction(function () use ($expense, $accountingService) {
            CashTransaction::query()
                ->where('source_type', 'expense')
                ->where('source_id', $expense->id)
                ->delete();

            $accountingService->removeSourceEntry('expense', $expense->id);
            $expense->delete();
        });

        return response()->json(null, 204);
    }
}
