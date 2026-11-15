<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SupplierPaymentResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'supplierId' => $this->supplier_id,
            'supplier' => new SupplierResource( $this->whenLoaded( 'supplier' ) ),
            'locationId' => $this->location_id,
            'location' => new LocationResource( $this->whenLoaded( 'location' ) ),
            'recordedById' => $this->recorded_by_id,
            'recordedBy' => new UserResource( $this->whenLoaded( 'recordedBy' ) ),
            'paymentDate' => $this->payment_date?->toDateString(),
            'paymentMethod' => $this->payment_method,
            'amount' => $this->amount,
            'reference' => $this->reference,
            'notes' => $this->notes,
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}