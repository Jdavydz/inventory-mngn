<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProductVariant extends Model
{
    protected $fillable = ['product_id', 'name', 'sku', 'barcode', 'attributes', 'cost_price', 'selling_price', 'reorder_level', 'is_active'];

    protected function casts(): array
    {
        return ['attributes' => 'array', 'cost_price' => 'float', 'selling_price' => 'float', 'reorder_level' => 'float', 'is_active' => 'boolean'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function stockItems(): HasMany
    {
        return $this->hasMany(StockItem::class, 'product_variant_id');
    }
}
