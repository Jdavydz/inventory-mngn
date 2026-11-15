<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CashTransaction extends Model {
    protected $fillable = [
        'type', 'amount', 'description', 'location_id', 'processed_by_id', 'reference', 'source_type', 'source_id',
    ];

    protected $casts = [
        'amount' => 'float',
    ];

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function processedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'processed_by_id' );
    }
}
