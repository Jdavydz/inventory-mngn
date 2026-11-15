<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserInvitation extends Model {
    protected $fillable = [
        'token',
        'email',
        'name',
        'role',
        'invited_by',
        'expires_at',
        'accepted_at',
    ];

    protected function casts(): array {
        return [
            'expires_at'  => 'datetime',
            'accepted_at' => 'datetime',
        ];
    }

    public function inviter(): BelongsTo {
        return $this->belongsTo( User::class, 'invited_by' );
    }

    public function isPending(): bool {
        return is_null( $this->accepted_at ) && $this->expires_at->isFuture();
    }
}
