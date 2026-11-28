<?php

namespace App\Models;

use Database\Factories\ServiceOrderFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ServiceOrder extends Model
{
    /** @use HasFactory<ServiceOrderFactory> */
    use HasFactory;

    protected $fillable = ['reference', 'customer_id', 'location_id', 'product_id', 'serial_number', 'vehicle_registration', 'issue_description', 'diagnosis', 'parts_used', 'estimated_cost', 'actual_cost', 'assigned_to_id', 'opened_by_id', 'status', 'due_at', 'closed_at'];

    protected function casts(): array
    {
        return ['parts_used' => 'array', 'estimated_cost' => 'float', 'actual_cost' => 'float', 'due_at' => 'datetime', 'closed_at' => 'datetime'];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function assignedTo(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_id');
    }
}
