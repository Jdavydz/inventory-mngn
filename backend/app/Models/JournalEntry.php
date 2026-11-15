<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class JournalEntry extends Model {
    protected $fillable = [
        'entry_number',
        'entry_date',
        'source_type',
        'source_id',
        'reference',
        'description',
        'created_by_id',
        'posted_at',
    ];

    protected $casts = [
        'entry_date' => 'date',
        'posted_at' => 'datetime',
    ];

    public function createdBy(): BelongsTo {
        return $this->belongsTo( User::class, 'created_by_id' );
    }

    public function lines(): HasMany {
        return $this->hasMany( JournalEntryLine::class );
    }
}