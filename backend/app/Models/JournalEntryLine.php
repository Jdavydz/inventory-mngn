<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JournalEntryLine extends Model {
    protected $fillable = [
        'journal_entry_id',
        'account_id',
        'location_id',
        'party_type',
        'party_id',
        'description',
        'debit',
        'credit',
    ];

    protected $casts = [
        'debit' => 'float',
        'credit' => 'float',
    ];

    public function journalEntry(): BelongsTo {
        return $this->belongsTo( JournalEntry::class );
    }

    public function account(): BelongsTo {
        return $this->belongsTo( Account::class );
    }

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }
}