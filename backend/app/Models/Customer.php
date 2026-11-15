<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends Model {
    protected $fillable = [
        'type', 'name', 'contact_person', 'email', 'phone', 'address',
        'credit_limit', 'payment_terms', 'balance', 'total_purchases', 'is_active',
    ];

    protected $casts = [
        'credit_limit' => 'float',
        'balance' => 'float',
        'total_purchases' => 'float',
        'is_active' => 'boolean',
    ];

    public function sales(): HasMany {
        return $this->hasMany( Sale::class );
    }
}
