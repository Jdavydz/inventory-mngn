<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchaseItem extends Model {
    protected $fillable = [
        'purchase_id', 'product_id', 'quantity', 'received_quantity',
        'unit_cost', 'total', 'expiry_date', 'batch_number',
    ];

    protected $casts = [
        'unit_cost' => 'float',
        'total' => 'float',
        'expiry_date' => 'date',
    ];

    public function purchase(): BelongsTo {
        return $this->belongsTo( Purchase::class );
    }

    public function product(): BelongsTo {
        return $this->belongsTo( Product::class );
    }
}
