<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StockTransferResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'transferNumber' => $this->transfer_number,
            'fromLocationId' => $this->from_location_id,
            'fromLocation' => new LocationResource( $this->whenLoaded( 'fromLocation' ) ),
            'toLocationId' => $this->to_location_id,
            'toLocation' => new LocationResource( $this->whenLoaded( 'toLocation' ) ),
            'requestedById' => $this->requested_by_id,
            'requestedBy' => new UserResource( $this->whenLoaded( 'requestedBy' ) ),
            'approvedById' => $this->approved_by_id,
            'approvedBy' => new UserResource( $this->whenLoaded( 'approvedBy' ) ),
            'items' => TransferItemResource::collection( $this->whenLoaded( 'items' ) ),
            'status' => $this->status,
            'notes' => $this->notes,
            'requestedAt' => $this->requested_at->toISOString(),
        ];
    }
}
