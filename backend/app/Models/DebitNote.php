<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class DebitNote extends Model {
    use SoftDeletes;
    protected $fillable = [
        'debit_note_number',
        'purchase_id',
        'supplier_id',
        'location_id',
        'issued_by_id',
        'issue_date',
        'subtotal',
        'tax',
        'total',
        'reason',
        'notes',
        'status',
    ];

    protected $casts = [
        'issue_date' => 'date',
        'subtotal' => 'float',
        'tax' => 'float',
        'total' => 'float',
    ];

    public function purchase(): BelongsTo {
        return $this->belongsTo( Purchase::class );
    }

    public function supplier(): BelongsTo {
        return $this->belongsTo( Supplier::class );
    }

    public function location(): BelongsTo {
        return $this->belongsTo( Location::class );
    }

    public function issuedBy(): BelongsTo {
        return $this->belongsTo( User::class, 'issued_by_id' );
    }

    public function items(): HasMany {
        return $this->hasMany( DebitNoteItem::class );
    }
}
