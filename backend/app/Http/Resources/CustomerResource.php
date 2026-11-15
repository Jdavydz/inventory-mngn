<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'name' => $this->name,
            'contactPerson' => $this->contact_person,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->address,
            'creditLimit' => $this->credit_limit,
            'paymentTerms' => $this->payment_terms,
            'balance' => $this->balance,
            'totalPurchases' => $this->total_purchases,
            'isActive' => $this->is_active,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
