<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SaleItemResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'productId' => $this->product_id,
            'product' => new ProductResource( $this->whenLoaded( 'product' ) ),
            'quantity' => $this->quantity,
            'unitPrice' => $this->unit_price,
            'discount' => $this->discount,
            'total' => $this->total,
        ];
    }
}
