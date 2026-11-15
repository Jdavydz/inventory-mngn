<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class SupplierPayment extends Model {
    use SoftDeletes;
    protected $fillable = [
        'supplier_id',
        'location_id',
        'recorded_by_id',
        'payment_date',
        'payment_method',
        'amount',
        'reference',
        'notes',
    ];

    protected $casts = [
        'payment_date' => 'date',
        'amount' => 'float',
    ];

    public function supplier(): BelongsTo {
        return $this->belongsTo( Supplier::class );
    }

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function recordedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'recorded_by_id' );
    }
}
