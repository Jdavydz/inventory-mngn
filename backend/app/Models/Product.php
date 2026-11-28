<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $fillable = [
        'name', 'generic_name', 'brand_name', 'manufacturer', 'sku', 'barcode',
        'category', 'unit', 'form', 'strength', 'cost_price', 'unit_cost',
        'selling_price', 'wholesale_price', 'reorder_level', 'max_stock_level',
        'requires_prescription', 'expiry_date', 'description', 'is_active',
    ];

    protected $casts = [
        'cost_price' => 'float',
        'unit_cost' => 'float',
        'selling_price' => 'float',
        'wholesale_price' => 'float',
        'requires_prescription' => 'boolean',
        'is_active' => 'boolean',
        'expiry_date' => 'date',
    ];

    public function stockItems(): HasMany
    {
        return $this->hasMany(StockItem::class);
    }

    public function saleItems(): HasMany
    {
        return $this->hasMany(SaleItem::class);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class);
    }
}
