<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AccountingPeriod;
use App\Services\PeriodLockService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountingPeriodController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = AccountingPeriod::query()
            ->with(['closedBy', 'lockedBy'])
            ->orderBy('start_date', 'desc');
        $periods = $request->filled('per_page')
            ? $query->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->get();

        return response()->json($periods);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
        ]);

        $period = AccountingPeriod::create($validated);

        return response()->json($period, 201);
    }

    public function close(int $id, Request $request, PeriodLockService $service): JsonResponse
    {
        try {
            $period = $service->closePeriod($id, $request->user()->id);

            return response()->json($period);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function reopen(int $id, PeriodLockService $service): JsonResponse
    {
        try {
            $period = $service->reopenPeriod($id);

            return response()->json($period);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function lock(int $id, Request $request, PeriodLockService $service): JsonResponse
    {
        try {
            $period = $service->lockPeriod($id, $request->user()->id);

            return response()->json($period);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function unlock(int $id, PeriodLockService $service): JsonResponse
    {
        try {
            $period = $service->unlockPeriod($id);

            return response()->json($period);
        } catch (\RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function createMonthly(Request $request, PeriodLockService $service): JsonResponse
    {
        $validated = $request->validate([
            'year' => 'required|integer|min:2000|max:2100',
        ]);

        $periods = $service->createMonthlyPeriods($validated['year']);

        return response()->json($periods, 201);
    }
}
