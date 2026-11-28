<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ProductController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Product::query()->with('variants');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('generic_name', 'like', "%{$search}%");
            });
        }

        if ($request->filled('category')) {
            $query->where('category', $request->category);
        }

        if ($request->filled('active')) {
            $query->where('is_active', filter_var($request->active, FILTER_VALIDATE_BOOLEAN));
        }

        return $this->resourceCollection($request, $query->orderBy('name'), ProductResource::class);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'genericName' => 'nullable|string|max:255',
            'brandName' => 'nullable|string|max:255',
            'manufacturer' => 'nullable|string|max:255',
            'sku' => 'required|string|unique:products,sku',
            'barcode' => 'nullable|string|unique:products,barcode',
            'category' => 'required|string|max:100',
            'unit' => 'required|string|max:50',
            'form' => 'nullable|string|max:50',
            'strength' => 'nullable|string|max:100',
            'costPrice' => 'required|numeric|min:0',
            'sellingPrice' => 'required|numeric|min:0',
            'wholesalePrice' => 'nullable|numeric|min:0',
            'reorderLevel' => 'required|integer|min:0',
            'maxStockLevel' => 'nullable|integer|min:0',
            'requiresPrescription' => 'boolean',
            'expiryDate' => 'nullable|date',
            'description' => 'nullable|string',
            'isActive' => 'boolean',
        ]);

        $product = Product::create([
            'name' => $data['name'],
            'generic_name' => $data['genericName'] ?? null,
            'brand_name' => $data['brandName'] ?? null,
            'manufacturer' => $data['manufacturer'] ?? null,
            'sku' => $data['sku'],
            'barcode' => $data['barcode'] ?? null,
            'category' => $data['category'],
            'unit' => $data['unit'],
            'form' => $data['form'] ?? null,
            'strength' => $data['strength'] ?? null,
            'cost_price' => $data['costPrice'],
            'selling_price' => $data['sellingPrice'],
            'wholesale_price' => $data['wholesalePrice'] ?? null,
            'reorder_level' => $data['reorderLevel'],
            'max_stock_level' => $data['maxStockLevel'] ?? null,
            'requires_prescription' => $data['requiresPrescription'] ?? false,
            'expiry_date' => $data['expiryDate'] ?? null,
            'description' => $data['description'] ?? null,
            'is_active' => $data['isActive'] ?? true,
        ]);

        return response()->json(new ProductResource($product), 201);
    }

    public function show(Product $product): JsonResponse
    {
        return response()->json(new ProductResource($product));
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'genericName' => 'nullable|string|max:255',
            'brandName' => 'nullable|string|max:255',
            'manufacturer' => 'nullable|string|max:255',
            'sku' => 'sometimes|string|unique:products,sku,'.$product->id,
            'barcode' => 'nullable|string|unique:products,barcode,'.$product->id,
            'category' => 'sometimes|string|max:100',
            'unit' => 'sometimes|string|max:50',
            'form' => 'nullable|string|max:50',
            'strength' => 'nullable|string|max:100',
            'costPrice' => 'sometimes|numeric|min:0',
            'sellingPrice' => 'sometimes|numeric|min:0',
            'wholesalePrice' => 'nullable|numeric|min:0',
            'reorderLevel' => 'sometimes|integer|min:0',
            'maxStockLevel' => 'nullable|integer|min:0',
            'requiresPrescription' => 'boolean',
            'expiryDate' => 'nullable|date',
            'description' => 'nullable|string',
            'isActive' => 'boolean',
        ]);

        $mapped = array_filter([
            'name' => $data['name'] ?? null,
            'generic_name' => $data['genericName'] ?? null,
            'brand_name' => $data['brandName'] ?? null,
            'manufacturer' => $data['manufacturer'] ?? null,
            'sku' => $data['sku'] ?? null,
            'barcode' => $data['barcode'] ?? null,
            'category' => $data['category'] ?? null,
            'unit' => $data['unit'] ?? null,
            'form' => $data['form'] ?? null,
            'strength' => $data['strength'] ?? null,
            'cost_price' => $data['costPrice'] ?? null,
            'selling_price' => $data['sellingPrice'] ?? null,
            'wholesale_price' => $data['wholesalePrice'] ?? null,
            'reorder_level' => $data['reorderLevel'] ?? null,
            'max_stock_level' => $data['maxStockLevel'] ?? null,
            'requires_prescription' => $data['requiresPrescription'] ?? null,
            'expiry_date' => $data['expiryDate'] ?? null,
            'description' => $data['description'] ?? null,
            'is_active' => $data['isActive'] ?? null,
        ], fn ($v) => ! is_null($v));

        $product->update($mapped);

        return response()->json(new ProductResource($product));
    }

    public function destroy(Product $product): JsonResponse
    {
        $product->delete();

        return response()->json(null, 204);
    }
}
