<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CreditNoteResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'creditNoteNumber' => $this->credit_note_number,
            'saleId' => $this->sale_id,
            'sale' => $this->whenLoaded('sale', fn () => new SaleResource($this->sale)),
            'customerId' => $this->customer_id,
            'customer' => $this->whenLoaded('customer', fn () => new CustomerResource($this->customer)),
            'locationId' => $this->location_id,
            'location' => $this->whenLoaded('location', fn () => new LocationResource($this->location)),
            'issuedById' => $this->issued_by_id,
            'issuedBy' => $this->whenLoaded('issuedBy', fn () => new UserResource($this->issuedBy)),
            'issueDate' => $this->issue_date?->toDateString(),
            'subtotal' => (float) $this->subtotal,
            'discount' => (float) $this->discount,
            'tax' => (float) $this->tax,
            'total' => (float) $this->total,
            'reason' => $this->reason,
            'refundMethod' => $this->refund_method,
            'restock' => (bool) $this->restock,
            'notes' => $this->notes,
            'status' => $this->status,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'saleItemId' => $item->sale_item_id,
                'productId' => $item->product_id,
                'product' => $item->product ? new ProductResource($item->product) : null,
                'description' => $item->description,
                'quantity' => (int) $item->quantity,
                'unitPrice' => (float) $item->unit_price,
                'discount' => (float) $item->discount,
                'total' => (float) $item->total,
            ])),
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}
