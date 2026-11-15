<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Account extends Model {
    protected $fillable = [
        'code',
        'name',
        'type',
        'category',
        'parent_id',
        'description',
        'is_system',
        'is_active',
    ];

    protected $casts = [
        'is_system' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function parent(): BelongsTo {
        return $this->belongsTo( Account::class, 'parent_id' );
    }

    public function children(): HasMany {
        return $this->hasMany( Account::class, 'parent_id' );
    }

    public function journalLines(): HasMany {
        return $this->hasMany( JournalEntryLine::class );
    }
}