<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ExpenseResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'category' => $this->category,
            'amount' => $this->amount,
            'description' => $this->description,
            'locationId' => $this->location_id,
            'location' => new LocationResource( $this->whenLoaded( 'location' ) ),
            'date' => $this->date->toDateString(),
            'approvedById' => $this->approved_by_id,
            'receipt' => $this->receipt,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
