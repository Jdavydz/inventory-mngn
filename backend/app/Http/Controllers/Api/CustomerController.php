<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CustomerController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Customer::query();

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('type')) {
            $query->where('type', $request->type);
        }

        if ($request->filled('from_date')) {
            $query->whereDate('created_at', '>=', $request->from_date);
        }

        if ($request->filled('to_date')) {
            $query->whereDate('created_at', '<=', $request->to_date);
        }

        $query->orderBy('name');
        if ($request->filled('per_page')) {
            $summary = [
                'wholesaleCount' => (clone $query)->where('type', 'wholesale')->count(),
                'retailCount' => (clone $query)->where('type', 'retail')->count(),
            ];

            return CustomerResource::collection($query->paginate(min(100, max(1, $request->integer('per_page')))))
                ->additional(['meta' => ['summary' => $summary]]);
        }

        return CustomerResource::collection($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => 'required|in:wholesale,retail',
            'name' => 'required|string|max:255',
            'contactPerson' => 'nullable|string|max:255',
            'email' => 'nullable|email',
            'phone' => 'required|string|max:20',
            'address' => 'nullable|string|max:500',
            'creditLimit' => 'nullable|numeric|min:0',
            'paymentTerms' => 'nullable|string|max:100',
            'isActive' => 'boolean',
        ]);

        $customer = Customer::create([
            'type' => $data['type'],
            'name' => $data['name'],
            'contact_person' => $data['contactPerson'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'],
            'address' => $data['address'] ?? null,
            'credit_limit' => $data['creditLimit'] ?? null,
            'payment_terms' => $data['paymentTerms'] ?? null,
            'is_active' => $data['isActive'] ?? true,
        ]);

        return response()->json(new CustomerResource($customer), 201);
    }

    public function show(Customer $customer): JsonResponse
    {
        return response()->json(new CustomerResource($customer));
    }

    public function update(Request $request, Customer $customer): JsonResponse
    {
        $data = $request->validate([
            'type' => 'sometimes|in:wholesale,retail',
            'name' => 'sometimes|string|max:255',
            'contactPerson' => 'nullable|string|max:255',
            'email' => 'nullable|email',
            'phone' => 'sometimes|string|max:20',
            'address' => 'nullable|string|max:500',
            'creditLimit' => 'nullable|numeric|min:0',
            'paymentTerms' => 'nullable|string|max:100',
            'isActive' => 'boolean',
        ]);

        $customer->update([
            'type' => $data['type'] ?? $customer->type,
            'name' => $data['name'] ?? $customer->name,
            'contact_person' => array_key_exists('contactPerson', $data) ? $data['contactPerson'] : $customer->contact_person,
            'email' => array_key_exists('email', $data) ? $data['email'] : $customer->email,
            'phone' => $data['phone'] ?? $customer->phone,
            'address' => array_key_exists('address', $data) ? $data['address'] : $customer->address,
            'credit_limit' => array_key_exists('creditLimit', $data) ? $data['creditLimit'] : $customer->credit_limit,
            'payment_terms' => array_key_exists('paymentTerms', $data) ? $data['paymentTerms'] : $customer->payment_terms,
            'is_active' => $data['isActive'] ?? $customer->is_active,
        ]);

        return response()->json(new CustomerResource($customer));
    }

    public function destroy(Customer $customer): JsonResponse
    {
        $customer->delete();

        return response()->json(null, 204);
    }
}
