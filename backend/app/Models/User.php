<?php

namespace App\Models;

use App\Support\Country;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'phone', 'password', 'role', 'plan', 'staff_role', 'status', 'terms_accepted_at', 'terms_version', 'marketing_opt_in', 'must_change_password', 'zone', 'monthly_goal', 'commission_rate', 'failed_logins', 'locked_until', 'tours', 'country'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    use HasApiTokens;

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'must_change_password' => 'boolean',
            'monthly_goal' => 'integer',
            'commission_rate' => 'integer',
            'locked_until' => 'datetime',
            'tours' => 'array',
        ];
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone ?? '',
            'role' => $this->role,
            'plan' => $this->plan,
            'mustChangePassword' => (bool) $this->must_change_password,
            'staffRole' => $this->staff_role,
            'country' => $this->country ?? 'MX',
            'isMaster' => Country::isMaster($this),
            // (object) para que en JSON salga {} y no [] cuando está vacío.
            'tours' => (object) ($this->tours ?? []),
        ];
    }
}
