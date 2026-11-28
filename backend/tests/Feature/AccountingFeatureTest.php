<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\User;
use App\Services\AccountingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AccountingFeatureTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_exposes_default_accounts_and_balanced_trial_balance_for_manual_entries(): void
    {
        $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $location = Location::query()->create([
            'name' => 'Main Branch',
            'type' => 'shop',
            'address' => 'Central',
            'manager' => 'Manager',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user);

        app(AccountingService::class)->ensureDefaultAccounts();

        $accountsResponse = $this->getJson('/api/accounting/accounts');
        $accountsResponse->assertOk();
        $cashAccount = collect($accountsResponse->json('data'))->firstWhere('code', '1000');
        $equityAccount = collect($accountsResponse->json('data'))->firstWhere('code', '3200');

        $this->assertNotNull($cashAccount);
        $this->assertNotNull($equityAccount);

        $createResponse = $this->postJson('/api/accounting/journal-entries', [
            'entryDate' => now()->toDateString(),
            'reference' => 'CAP-001',
            'description' => 'Capital introduced',
            'lines' => [
                [
                    'accountId' => $cashAccount['id'],
                    'locationId' => $location->id,
                    'description' => 'Cash added',
                    'debit' => 2500,
                    'credit' => 0,
                ],
                [
                    'accountId' => $equityAccount['id'],
                    'locationId' => $location->id,
                    'description' => 'Owner capital',
                    'debit' => 0,
                    'credit' => 2500,
                ],
            ],
        ]);

        $createResponse->assertCreated();

        $trialBalanceResponse = $this->getJson('/api/accounting/reports/trial-balance?from_date='.now()->toDateString().'&to_date='.now()->toDateString());
        $trialBalanceResponse->assertOk()
            ->assertJsonPath('totals.debits', 2500)
            ->assertJsonPath('totals.credits', 2500);

        $this->assertSame(
            2500.0,
            (float) collect($trialBalanceResponse->json('accounts'))->firstWhere('code', '1000')['balance']
        );
    }
}
