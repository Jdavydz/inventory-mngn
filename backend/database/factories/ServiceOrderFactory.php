<?php

namespace Database\Factories;

use App\Models\Location;
use App\Models\ServiceOrder;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ServiceOrder>
 */
class ServiceOrderFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'reference' => 'SRV-'.fake()->unique()->numerify('######'),
            'location_id' => Location::factory(),
            'opened_by_id' => User::factory(),
            'issue_description' => fake()->sentence(),
            'estimated_cost' => 0,
            'status' => 'intake',
        ];
    }
}
