<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountingReportController extends Controller {
    public function overview( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json(
            $accountingService->overview( $request->from_date, $request->to_date )
        );
    }

    public function trialBalance( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json(
            $accountingService->trialBalance( $request->from_date, $request->to_date )
        );
    }

    public function profitAndLoss( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json(
            $accountingService->profitAndLoss( $request->from_date, $request->to_date )
        );
    }

    public function statementOfFinancialPosition( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json(
            $accountingService->statementOfFinancialPosition( $request->to_date )
        );
    }

    public function cashFlow( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json(
            $accountingService->cashFlow( $request->from_date, $request->to_date )
        );
    }

    public function tax( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json(
            $accountingService->taxReport( $request->from_date, $request->to_date )
        );
    }

    public function debtors( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json( $accountingService->debtors( $request->to_date ) );
    }

    public function creditors( Request $request, AccountingService $accountingService ): JsonResponse {
        return response()->json( $accountingService->creditors( $request->to_date ) );
    }
}