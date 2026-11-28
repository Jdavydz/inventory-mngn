<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SupplierResource;
use App\Models\Supplier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SupplierController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Supplier::query();

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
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
                'activeCount' => (clone $query)->where('is_active', true)->count(),
                'topRatedCount' => (clone $query)->where('rating', '>=', 5)->count(),
                'averageRating' => round((float) (clone $query)->avg('rating'), 1),
            ];

            return SupplierResource::collection($query->paginate(min(100, max(1, $request->integer('per_page')))))
                ->additional(['meta' => ['summary' => $summary]]);
        }

        return SupplierResource::collection($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'contactPerson' => 'nullable|string|max:255',
            'email' => 'nullable|email',
            'phone' => 'required|string|max:20',
            'address' => 'nullable|string|max:500',
            'paymentTerms' => 'nullable|string|max:100',
            'rating' => 'nullable|numeric|min:0|max:5',
            'isActive' => 'boolean',
        ]);

        $supplier = Supplier::create([
            'name' => $data['name'],
            'contact_person' => $data['contactPerson'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'],
            'address' => $data['address'] ?? null,
            'payment_terms' => $data['paymentTerms'] ?? null,
            'rating' => $data['rating'] ?? null,
            'is_active' => $data['isActive'] ?? true,
        ]);

        return response()->json(new SupplierResource($supplier), 201);
    }

    public function show(Supplier $supplier): JsonResponse
    {
        return response()->json(new SupplierResource($supplier));
    }

    public function update(Request $request, Supplier $supplier): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'contactPerson' => 'nullable|string|max:255',
            'email' => 'nullable|email',
            'phone' => 'sometimes|string|max:20',
            'address' => 'nullable|string|max:500',
            'paymentTerms' => 'nullable|string|max:100',
            'rating' => 'nullable|numeric|min:0|max:5',
            'isActive' => 'boolean',
        ]);

        $supplier->update([
            'name' => $data['name'] ?? $supplier->name,
            'contact_person' => array_key_exists('contactPerson', $data) ? $data['contactPerson'] : $supplier->contact_person,
            'email' => array_key_exists('email', $data) ? $data['email'] : $supplier->email,
            'phone' => $data['phone'] ?? $supplier->phone,
            'address' => array_key_exists('address', $data) ? $data['address'] : $supplier->address,
            'payment_terms' => array_key_exists('paymentTerms', $data) ? $data['paymentTerms'] : $supplier->payment_terms,
            'rating' => array_key_exists('rating', $data) ? $data['rating'] : $supplier->rating,
            'is_active' => $data['isActive'] ?? $supplier->is_active,
        ]);

        return response()->json(new SupplierResource($supplier));
    }

    public function destroy(Supplier $supplier): JsonResponse
    {
        $supplier->delete();

        return response()->json(null, 204);
    }
}
