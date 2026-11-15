<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class CustomerReceipt extends Model {
    use SoftDeletes;
    protected $fillable = [
        'customer_id',
        'location_id',
        'recorded_by_id',
        'receipt_date',
        'payment_method',
        'amount',
        'reference',
        'notes',
    ];

    protected $casts = [
        'receipt_date' => 'date',
        'amount' => 'float',
    ];

    public function customer(): BelongsTo {
        return $this->belongsTo( Customer::class );
    }

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function recordedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'recorded_by_id' );
    }
}
