<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AccountResource extends JsonResource {
    public function toArray( Request $request ): array {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'type' => $this->type,
            'category' => $this->category,
            'parentId' => $this->parent_id,
            'parent' => new AccountResource( $this->whenLoaded( 'parent' ) ),
            'description' => $this->description,
            'isSystem' => $this->is_system,
            'isActive' => $this->is_active,
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}