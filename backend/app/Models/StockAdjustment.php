<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockAdjustment extends Model
{
    protected $fillable = [
        'stock_item_id', 'product_id', 'location_id', 'adjusted_by_id',
        'quantity_before', 'quantity_after', 'quantity_delta', 'reason',
    ];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function location()
    {
        return $this->belongsTo(Location::class);
    }

    public function adjustedBy()
    {
        return $this->belongsTo(User::class, 'adjusted_by_id');
    }
}
