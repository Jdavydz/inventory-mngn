<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DebitNoteResource extends JsonResource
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
            'debitNoteNumber' => $this->debit_note_number,
            'purchaseId' => $this->purchase_id,
            'purchase' => $this->whenLoaded('purchase', fn () => new PurchaseResource($this->purchase)),
            'supplierId' => $this->supplier_id,
            'supplier' => $this->whenLoaded('supplier', fn () => new SupplierResource($this->supplier)),
            'locationId' => $this->location_id,
            'location' => $this->whenLoaded('location', fn () => new LocationResource($this->location)),
            'issuedById' => $this->issued_by_id,
            'issuedBy' => $this->whenLoaded('issuedBy', fn () => new UserResource($this->issuedBy)),
            'issueDate' => $this->issue_date?->toDateString(),
            'subtotal' => (float) $this->subtotal,
            'tax' => (float) $this->tax,
            'total' => (float) $this->total,
            'reason' => $this->reason,
            'notes' => $this->notes,
            'status' => $this->status,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'purchaseItemId' => $item->purchase_item_id,
                'productId' => $item->product_id,
                'product' => $item->product ? new ProductResource($item->product) : null,
                'description' => $item->description,
                'quantity' => (int) $item->quantity,
                'unitCost' => (float) $item->unit_cost,
                'total' => (float) $item->total,
            ])),
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}
