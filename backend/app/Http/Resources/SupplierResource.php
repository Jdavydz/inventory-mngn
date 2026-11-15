<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SupplierResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'contactPerson' => $this->contact_person,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->address,
            'paymentTerms' => $this->payment_terms,
            'rating' => $this->rating,
            'balance' => $this->balance,
            'isActive' => $this->is_active,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
