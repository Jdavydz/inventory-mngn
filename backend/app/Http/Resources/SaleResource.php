<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SaleResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'invoiceNumber' => $this->invoice_number,
            'customerId' => $this->customer_id,
            'customer' => new CustomerResource( $this->whenLoaded( 'customer' ) ),
            'locationId' => $this->location_id,
            'location' => new LocationResource( $this->whenLoaded( 'location' ) ),
            'soldById' => $this->sold_by_id,
            'soldBy' => new UserResource( $this->whenLoaded( 'soldBy' ) ),
            'items' => SaleItemResource::collection( $this->whenLoaded( 'items' ) ),
            'subtotal' => $this->subtotal,
            'discount' => $this->discount,
            'tax' => $this->tax,
            'total' => $this->total,
            'amountPaid' => $this->amount_paid,
            'change' => $this->change,
            'paymentMethod' => $this->payment_method,
            'status' => $this->status,
            'notes' => $this->notes,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
