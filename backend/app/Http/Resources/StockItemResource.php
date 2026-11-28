<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StockItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'productId' => $this->product_id,
            'product' => new ProductResource($this->whenLoaded('product')),
            'productVariantId' => $this->product_variant_id,
            'variant' => new ProductVariantResource($this->whenLoaded('variant')),
            'serialNumber' => $this->serial_number,
            'warrantyUntil' => $this->warranty_until?->toDateString(),
            'locationId' => $this->location_id,
            'location' => new LocationResource($this->whenLoaded('location')),
            'quantity' => $this->quantity,
            'reservedQuantity' => $this->reserved_quantity,
            'availableQuantity' => $this->available_quantity,
            'batchNumber' => $this->batch_number,
            'expiryDate' => $this->expiry_date?->toDateString(),
            'updatedAt' => $this->updated_at->toISOString(),
        ];
    }
}
