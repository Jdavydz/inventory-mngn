<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JournalEntryLineResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'accountId' => $this->account_id,
            'account' => new AccountResource( $this->whenLoaded( 'account' ) ),
            'locationId' => $this->location_id,
            'partyType' => $this->party_type,
            'partyId' => $this->party_id,
            'description' => $this->description,
            'debit' => $this->debit,
            'credit' => $this->credit,
        ];
    }
}