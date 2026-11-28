<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'google_id',
        'password',
        'role',
        'permissions',
        'location_id',
        'avatar',
        'phone',
        'location',
        'is_active',
        'last_login_at',
        'email_verification_token',
        'email_verified_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'permissions' => 'array',
        ];
    }

    public function locationModel()
    {
        return $this->belongsTo(Location::class, 'location_id');
    }

    public function hasFullAccess(): bool
    {
        return in_array($this->role, ['super_admin', 'administrator'], true);
    }

    public function canAccessModule(string $module, string $action): bool
    {
        if ($module === 'dashboard' && $action === 'view') {
            return true;
        }

        if ($this->hasFullAccess()) {
            return true;
        }

        $actions = $this->permissions[$module] ?? [];

        return $action === 'view' ? count($actions) > 0 : in_array($action, $actions, true);
    }

    public function canAccessLocation(int|string|null $locationId): bool
    {
        return $this->hasFullAccess() || ($locationId !== null && (string) $this->location_id === (string) $locationId);
    }
}
