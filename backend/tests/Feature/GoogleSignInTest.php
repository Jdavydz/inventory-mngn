<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GoogleSignInTest extends TestCase
{
    use RefreshDatabase;

    public function test_google_sign_in_reports_missing_client_configuration(): void
    {
        config(['services.google.client_id' => null]);

        $this->postJson('/api/auth/google', ['credential' => 'test-token'])
            ->assertServiceUnavailable()
            ->assertJsonPath('message', 'Google sign-in is not configured.');
    }

    public function test_google_sign_in_rejects_an_invalid_id_token(): void
    {
        config(['services.google.client_id' => 'inventory-web-client']);

        $this->postJson('/api/auth/google', ['credential' => 'invalid-token'])
            ->assertUnauthorized();
    }

    public function test_google_sign_in_creates_and_then_recognizes_the_initial_administrator(): void
    {
        config(['services.google.client_id' => 'inventory-web-client']);
        $credential = $this->signedGoogleCredential();

        $this->postJson('/api/auth/google', ['credential' => $credential])
            ->assertOk()
            ->assertJsonPath('user.email', 'first.admin@gmail.com')
            ->assertJsonPath('user.role', 'super_admin');

        $this->assertDatabaseCount('users', 1);
        $user = User::query()->firstOrFail();
        $this->assertNotNull($user->email_verified_at);
        $this->assertSame('google-subject-1', $user->google_id);

        $this->postJson('/api/auth/google', ['credential' => $credential])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id);

        $this->assertDatabaseCount('users', 1);
    }

    private function signedGoogleCredential(): string
    {
        $privateKey = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        $keyDetails = openssl_pkey_get_details($privateKey);
        $encode = fn (array $value): string => rtrim(strtr(base64_encode(json_encode($value, JSON_THROW_ON_ERROR)), '+/', '-_'), '=');
        $encodeBytes = fn (string $value): string => rtrim(strtr(base64_encode($value), '+/', '-_'), '=');

        Http::fake([
            'https://www.googleapis.com/oauth2/v3/certs' => Http::response([
                'keys' => [[
                    'kid' => 'test-google-key',
                    'kty' => 'RSA',
                    'alg' => 'RS256',
                    'n' => $encodeBytes($keyDetails['rsa']['n']),
                    'e' => $encodeBytes($keyDetails['rsa']['e']),
                ]],
            ]),
        ]);

        $header = $encode(['alg' => 'RS256', 'kid' => 'test-google-key', 'typ' => 'JWT']);
        $claims = $encode([
            'iss' => 'https://accounts.google.com',
            'aud' => 'inventory-web-client',
            'sub' => 'google-subject-1',
            'email' => 'first.admin@gmail.com',
            'email_verified' => true,
            'name' => 'First Administrator',
            'iat' => time(),
            'exp' => time() + 300,
        ]);
        openssl_sign($header.'.'.$claims, $signature, $privateKey, OPENSSL_ALGO_SHA256);

        return $header.'.'.$claims.'.'.rtrim(strtr(base64_encode($signature), '+/', '-_'), '=');
    }
}
