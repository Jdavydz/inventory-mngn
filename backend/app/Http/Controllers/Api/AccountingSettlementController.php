<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerReceiptResource;
use App\Http\Resources\SupplierPaymentResource;
use App\Models\CashTransaction;
use App\Models\CustomerReceipt;
use App\Models\SupplierPayment;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class AccountingSettlementController extends Controller
{
    public function customerReceipts(Request $request): AnonymousResourceCollection
    {
        $query = CustomerReceipt::query()->with(['customer', 'location', 'recordedBy'])->latest('receipt_date');

        if ($request->filled('customer_id')) {
            $query->where('customer_id', $request->customer_id);
        }

        if ($request->filled('from_date')) {
            $query->whereDate('receipt_date', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('receipt_date', '<=', $request->to_date);
        }

        return $this->resourceCollection($request, $query, CustomerReceiptResource::class);
    }

    public function storeCustomerReceipt(Request $request, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'customerId' => 'required|exists:customers,id',
            'locationId' => 'required|exists:locations,id',
            'receiptDate' => 'required|date',
            'paymentMethod' => 'required|in:cash,card,transfer',
            'amount' => 'required|numeric|min:0.01',
            'reference' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        $receipt = DB::transaction(function () use ($data, $request, $accountingService) {
            $receipt = CustomerReceipt::create([
                'customer_id' => $data['customerId'],
                'location_id' => $data['locationId'],
                'recorded_by_id' => $request->user()->id,
                'receipt_date' => $data['receiptDate'],
                'payment_method' => $data['paymentMethod'],
                'amount' => $data['amount'],
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            CashTransaction::updateOrCreate(
                ['source_type' => 'customer_receipt', 'source_id' => $receipt->id],
                [
                    'type' => 'customer_receipt',
                    'amount' => $receipt->amount,
                    'description' => 'Customer receipt'.($receipt->reference ? ' '.$receipt->reference : ''),
                    'location_id' => $receipt->location_id,
                    'processed_by_id' => $request->user()->id,
                    'reference' => $receipt->reference,
                ]
            );

            $accountingService->syncCustomerReceipt($receipt->fresh(), $request->user());

            return $receipt->load(['customer', 'location', 'recordedBy']);
        });

        return response()->json(new CustomerReceiptResource($receipt), 201);
    }

    public function supplierPayments(Request $request): AnonymousResourceCollection
    {
        $query = SupplierPayment::query()->with(['supplier', 'location', 'recordedBy'])->latest('payment_date');

        if ($request->filled('supplier_id')) {
            $query->where('supplier_id', $request->supplier_id);
        }

        if ($request->filled('from_date')) {
            $query->whereDate('payment_date', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('payment_date', '<=', $request->to_date);
        }

        return $this->resourceCollection($request, $query, SupplierPaymentResource::class);
    }

    public function storeSupplierPayment(Request $request, AccountingService $accountingService): JsonResponse
    {
        $data = $request->validate([
            'supplierId' => 'required|exists:suppliers,id',
            'locationId' => 'required|exists:locations,id',
            'paymentDate' => 'required|date',
            'paymentMethod' => 'required|in:cash,card,transfer',
            'amount' => 'required|numeric|min:0.01',
            'reference' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        $payment = DB::transaction(function () use ($data, $request, $accountingService) {
            $payment = SupplierPayment::create([
                'supplier_id' => $data['supplierId'],
                'location_id' => $data['locationId'],
                'recorded_by_id' => $request->user()->id,
                'payment_date' => $data['paymentDate'],
                'payment_method' => $data['paymentMethod'],
                'amount' => $data['amount'],
                'reference' => $data['reference'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            CashTransaction::updateOrCreate(
                ['source_type' => 'supplier_payment', 'source_id' => $payment->id],
                [
                    'type' => 'supplier_payment',
                    'amount' => $payment->amount,
                    'description' => 'Supplier payment'.($payment->reference ? ' '.$payment->reference : ''),
                    'location_id' => $payment->location_id,
                    'processed_by_id' => $request->user()->id,
                    'reference' => $payment->reference,
                ]
            );

            $accountingService->syncSupplierPayment($payment->fresh(), $request->user());

            return $payment->load(['supplier', 'location', 'recordedBy']);
        });

        return response()->json(new SupplierPaymentResource($payment), 201);
    }

    public function destroyCustomerReceipt(Request $request, CustomerReceipt $receipt): JsonResponse
    {
        return DB::transaction(function () use ($receipt, $request) {
            // Delete associated cash transactions
            CashTransaction::where('source_type', 'customer_receipt')
                ->where('source_id', $receipt->id)
                ->delete();

            // Set deleted_by_id before soft delete
            $receipt->deleted_by_id = $request->user()->id;
            $receipt->save();

            // Soft delete (observer will handle journal reversal and balance refresh)
            $receipt->delete();

            return response()->json(null, 204);
        });
    }

    public function destroySupplierPayment(Request $request, SupplierPayment $payment): JsonResponse
    {
        return DB::transaction(function () use ($payment, $request) {
            // Delete associated cash transactions
            CashTransaction::where('source_type', 'supplier_payment')
                ->where('source_id', $payment->id)
                ->delete();

            // Set deleted_by_id before soft delete
            $payment->deleted_by_id = $request->user()->id;
            $payment->save();

            // Soft delete (observer will handle journal reversal and balance refresh)
            $payment->delete();

            return response()->json(null, 204);
        });
    }
}
