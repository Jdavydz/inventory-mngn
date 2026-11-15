<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransferItemResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'productId' => $this->product_id,
            'product' => new ProductResource( $this->whenLoaded( 'product' ) ),
            'requestedQuantity' => $this->requested_quantity,
            'approvedQuantity' => $this->approved_quantity,
            'dispatchedQuantity' => $this->dispatched_quantity,
            'receivedQuantity' => $this->received_quantity,
        ];
    }
}
