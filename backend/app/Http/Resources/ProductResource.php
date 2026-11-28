<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'genericName' => $this->generic_name,
            'brandName' => $this->brand_name,
            'manufacturer' => $this->manufacturer,
            'sku' => $this->sku,
            'barcode' => $this->barcode,
            'category' => $this->category,
            'unit' => $this->unit,
            'form' => $this->form,
            'strength' => $this->strength,
            'costPrice' => $this->cost_price,
            'unitCost' => $this->unit_cost,
            'sellingPrice' => $this->selling_price,
            'wholesalePrice' => $this->wholesale_price,
            'reorderLevel' => $this->reorder_level,
            'maxStockLevel' => $this->max_stock_level,
            'requiresPrescription' => $this->requires_prescription,
            'expiryDate' => $this->expiry_date?->toDateString(),
            'description' => $this->description,
            'isActive' => $this->is_active,
            'createdAt' => $this->created_at->toISOString(),
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
        ];
    }
}
