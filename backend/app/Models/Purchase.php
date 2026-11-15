<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Purchase extends Model {
    use SoftDeletes;
    protected $fillable = [
        'po_number', 'supplier_id', 'location_id', 'subtotal', 'tax', 'total',
        'amount_paid', 'status', 'expected_date', 'received_date', 'notes',
    ];

    protected $casts = [
        'subtotal' => 'float',
        'tax' => 'float',
        'total' => 'float',
        'amount_paid' => 'float',
        'expected_date' => 'date',
        'received_date' => 'date',
    ];

    public function supplier(): BelongsTo {
        return $this->belongsTo( Supplier::class );
    }

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function items(): HasMany {
        return $this->hasMany( PurchaseItem::class );
    }
}
