<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CashTransactionResource;
use App\Models\CashTransaction;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CashController extends Controller {
    public function index( Request $request ): AnonymousResourceCollection {
        $query = CashTransaction::with( [ 'location', 'processedBy' ] );

        if ( $request->filled( 'search' ) ) {
            $search = $request->search;
            $query->where( 'description', 'like', "%{$search}%" );
        }

        if ( $request->filled( 'location_id' ) ) {
            $query->where( 'location_id', $request->location_id );
        }

        if ( $request->filled( 'type' ) ) {
            $query->where( 'type', $request->type );
        }

        if ( $request->filled( 'from_date' ) ) {
            $query->whereDate( 'created_at', '>=', $request->from_date );
        }

        if ( $request->filled( 'to_date' ) ) {
            $query->whereDate( 'created_at', '<=', $request->to_date );
        }

        return CashTransactionResource::collection( $query->latest()->get() );
    }

    public function store( Request $request, AccountingService $accountingService ): JsonResponse {
        $data = $request->validate( [
            'type' => 'required|in:sale,purchase,expense,salary,logistics,deposit,withdrawal,miscellaneous,customer_receipt,supplier_payment',
            'amount' => 'required|numeric|min:0',
            'description' => 'required|string|max:500',
            'locationId' => 'required|exists:locations,id',
            'reference' => 'nullable|string|max:100',
        ] );

        $transaction = CashTransaction::create( [
            'type' => $data[ 'type' ],
            'amount' => $data[ 'amount' ],
            'description' => $data[ 'description' ],
            'location_id' => $data[ 'locationId' ],
            'processed_by_id' => $request->user()->id,
            'reference' => $data[ 'reference' ] ?? null,
        ] );

        $accountingService->syncCashTransaction( $transaction, $request->user() );

        $transaction->load( [ 'location', 'processedBy' ] );

        return response()->json( new CashTransactionResource( $transaction ), 201 );
    }

    public function summary( Request $request ): JsonResponse {
        $locationId = $request->location_id;
        $inflows = [ 'sale', 'deposit', 'customer_receipt' ];
        $outflows = [ 'purchase', 'expense', 'salary', 'logistics', 'withdrawal', 'miscellaneous', 'supplier_payment' ];

        $query = CashTransaction::query();
        if ( $locationId ) {
            $query->where( 'location_id', $locationId );
        }

        $totalIn = ( clone $query )->whereIn( 'type', $inflows )->sum( 'amount' );
        $totalOut = ( clone $query )->whereIn( 'type', $outflows )->sum( 'amount' );

        return response()->json( [
            'totalIn' => $totalIn,
            'totalOut' => $totalOut,
            'balance' => $totalIn - $totalOut,
        ] );
    }
}
