<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Supplier extends Model {
    protected $fillable = [
        'name', 'contact_person', 'email', 'phone', 'address',
        'payment_terms', 'rating', 'balance', 'is_active',
    ];

    protected $casts = [
        'rating' => 'float',
        'balance' => 'float',
        'is_active' => 'boolean',
    ];

    public function purchases(): HasMany {
        return $this->hasMany( Purchase::class );
    }
}
