<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AccountingPeriod extends Model {
    protected $fillable = [
        'name',
        'start_date',
        'end_date',
        'status',
        'closed_by_id',
        'closed_at',
        'locked_by_id',
        'locked_at',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'closed_at' => 'datetime',
        'locked_at' => 'datetime',
    ];

    public function closedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'closed_by_id' );
    }

    public function lockedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'locked_by_id' );
    }

    public function isOpen(): bool {
        return $this->status === 'open';
    }

    public function isClosed(): bool {
        return in_array( $this->status, [ 'closed', 'locked' ], true );
    }

    public function isLocked(): bool {
        return $this->status === 'locked';
    }
}
