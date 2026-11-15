<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Expense extends Model {
    use SoftDeletes;
    protected $fillable = [
        'category', 'amount', 'description', 'location_id', 'date',
        'approved_by_id', 'receipt',
    ];

    protected $casts = [
        'amount' => 'float',
        'date' => 'date',
    ];

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function approvedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'approved_by_id' );
    }
}
