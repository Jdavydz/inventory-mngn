<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StockItemResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'productId' => $this->product_id,
            'product' => new ProductResource( $this->whenLoaded( 'product' ) ),
            'locationId' => $this->location_id,
            'location' => new LocationResource( $this->whenLoaded( 'location' ) ),
            'quantity' => $this->quantity,
            'reservedQuantity' => $this->reserved_quantity,
            'availableQuantity' => $this->available_quantity,
            'batchNumber' => $this->batch_number,
            'expiryDate' => $this->expiry_date?->toDateString(),
            'updatedAt' => $this->updated_at->toISOString(),
        ];
    }
}
