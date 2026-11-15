<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CashTransactionResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'amount' => $this->amount,
            'description' => $this->description,
            'locationId' => $this->location_id,
            'location' => new LocationResource( $this->whenLoaded( 'location' ) ),
            'processedById' => $this->processed_by_id,
            'processedBy' => new UserResource( $this->whenLoaded( 'processedBy' ) ),
            'reference' => $this->reference,
            'sourceType' => $this->source_type,
            'sourceId' => $this->source_id,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
