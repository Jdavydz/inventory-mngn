<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Sale extends Model {
    use SoftDeletes;
    protected $fillable = [
        'invoice_number', 'customer_id', 'location_id', 'sold_by_id',
        'subtotal', 'discount', 'tax', 'total', 'amount_paid', 'change',
        'payment_method', 'status', 'notes',
    ];

    protected $casts = [
        'subtotal' => 'float',
        'discount' => 'float',
        'tax' => 'float',
        'total' => 'float',
        'amount_paid' => 'float',
        'change' => 'float',
    ];

    public function customer(): BelongsTo {
        return $this->belongsTo( Customer::class );
    }

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function soldBy(): BelongsTo {
        return $this->belongsTo( User::class, 'sold_by_id' );
    }

    public function items(): HasMany {
        return $this->hasMany( SaleItem::class );
    }
}
