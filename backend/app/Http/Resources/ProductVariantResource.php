<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductVariantResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'productId' => $this->product_id,
            'name' => $this->name,
            'sku' => $this->sku,
            'barcode' => $this->barcode,
            'attributes' => $this->resource->getAttribute('attributes') ?? [],
            'costPrice' => $this->cost_price,
            'sellingPrice' => $this->selling_price,
            'reorderLevel' => $this->reorder_level,
            'isActive' => $this->is_active,
        ];
    }
}
