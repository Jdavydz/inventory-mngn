<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class StockTransfer extends Model {
    use SoftDeletes;
    protected $fillable = [
        'transfer_number', 'from_location_id', 'to_location_id',
        'requested_by_id', 'approved_by_id', 'status', 'notes', 'requested_at',
    ];

    protected $casts = [
        'requested_at' => 'datetime',
    ];

    public function fromLocation(): BelongsTo {
        return $this->belongsTo( Location::class, 'from_location_id' );
    }

    public function toLocation(): BelongsTo {
        return $this->belongsTo( Location::class, 'to_location_id' );
    }

    public function requestedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'requested_by_id' );
    }

    public function approvedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'approved_by_id' );
    }

    public function items(): HasMany {
        return $this->hasMany( TransferItem::class );
    }
}
