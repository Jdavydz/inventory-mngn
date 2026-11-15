<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JournalEntryResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'entryNumber' => $this->entry_number,
            'entryDate' => $this->entry_date?->toDateString(),
            'sourceType' => $this->source_type,
            'sourceId' => $this->source_id,
            'reference' => $this->reference,
            'description' => $this->description,
            'createdById' => $this->created_by_id,
            'createdBy' => new UserResource( $this->whenLoaded( 'createdBy' ) ),
            'postedAt' => $this->posted_at?->toISOString(),
            'lines' => JournalEntryLineResource::collection( $this->whenLoaded( 'lines' ) ),
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}