<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PurchaseItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'productId' => $this->product_id,
            'productVariantId' => $this->product_variant_id,
            'variant' => new ProductVariantResource($this->whenLoaded('variant')),
            'product' => new ProductResource($this->whenLoaded('product')),
            'quantity' => $this->quantity,
            'receivedQuantity' => $this->received_quantity,
            'unitCost' => $this->unit_cost,
            'total' => $this->total,
            'expiryDate' => $this->expiry_date?->toDateString(),
            'batchNumber' => $this->batch_number,
        ];
    }
}
