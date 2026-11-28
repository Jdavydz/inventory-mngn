<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockItem extends Model
{
    protected $fillable = [
        'product_id', 'location_id', 'quantity', 'reserved_quantity',
        'batch_number', 'expiry_date', 'product_variant_id', 'serial_number',
    ];

    protected $casts = [
        'expiry_date' => 'date',
        'warranty_until' => 'date',
    ];

    protected $appends = ['available_quantity'];

    public function getAvailableQuantityAttribute(): int
    {
        return max(0, $this->quantity - $this->reserved_quantity);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }
}
