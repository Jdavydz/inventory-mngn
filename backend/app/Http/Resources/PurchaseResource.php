<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PurchaseResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'poNumber' => $this->po_number,
            'supplierId' => $this->supplier_id,
            'supplier' => new SupplierResource( $this->whenLoaded( 'supplier' ) ),
            'locationId' => $this->location_id,
            'location' => new LocationResource( $this->whenLoaded( 'location' ) ),
            'items' => PurchaseItemResource::collection( $this->whenLoaded( 'items' ) ),
            'subtotal' => $this->subtotal,
            'tax' => $this->tax,
            'total' => $this->total,
            'amountPaid' => $this->amount_paid,
            'status' => $this->status,
            'expectedDate' => $this->expected_date?->toDateString(),
            'receivedDate' => $this->received_date?->toDateString(),
            'notes' => $this->notes,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
