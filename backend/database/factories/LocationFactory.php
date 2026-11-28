<?php

namespace Database\Factories;

use App\Models\Location;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Location>
 */
class LocationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->company().' Branch',
            'type' => fake()->randomElement(['shop', 'warehouse']),
            'address' => fake()->address(),
            'manager' => fake()->name(),
            'is_active' => true,
        ];
    }
}
