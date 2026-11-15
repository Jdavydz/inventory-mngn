<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DocumentApproval extends Model {
    protected $fillable = [
        'document_type',
        'document_id',
        'submitted_by_id',
        'submitted_at',
        'approved_by_id',
        'approved_at',
        'rejected_by_id',
        'rejected_at',
        'rejection_reason',
        'status',
    ];

    protected $casts = [
        'submitted_at' => 'datetime',
        'approved_at' => 'datetime',
        'rejected_at' => 'datetime',
    ];

    public function submittedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'submitted_by_id' );
    }

    public function approvedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'approved_by_id' );
    }

    public function rejectedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'rejected_by_id' );
    }
}
