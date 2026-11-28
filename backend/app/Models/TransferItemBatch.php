<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TransferItemBatch extends Model
{
    protected $fillable = ['transfer_item_id', 'source_stock_item_id', 'quantity'];

    public function transferItem(): BelongsTo
    {
        return $this->belongsTo(TransferItem::class);
    }

    public function sourceStockItem(): BelongsTo
    {
        return $this->belongsTo(StockItem::class, 'source_stock_item_id');
    }
}
