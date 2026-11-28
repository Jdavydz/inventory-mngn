<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class GoogleIdTokenVerifier
{
    /** @return array<string, mixed>|null */
    public function verify(string $credential): ?array
    {
        $parts = explode('.', $credential);
        if (count($parts) !== 3) {
            return $this->reject('malformed_token');
        }

        [$encodedHeader, $encodedClaims, $encodedSignature] = $parts;
        $header = $this->decode($encodedHeader);
        $claims = $this->decode($encodedClaims);
        $signature = $this->decodeBytes($encodedSignature);
        $clientId = config('services.google.client_id');

        if (! $header || ! $claims || ! $signature || ! $clientId || ($header['alg'] ?? null) !== 'RS256') {
            return $this->reject('invalid_header_or_missing_client_id');
        }

        $key = $this->signingKey((string) ($header['kid'] ?? ''));
        if (! $key) {
            return $this->reject('signing_key_unavailable');
        }

        $publicKey = openssl_pkey_get_public($key);
        if (! $publicKey) {
            return $this->reject('invalid_signing_certificate');
        }
        if (openssl_verify($encodedHeader.'.'.$encodedClaims, $signature, $publicKey, OPENSSL_ALGO_SHA256) !== 1) {
            return $this->reject('signature_mismatch');
        }

        $now = time();
        if (! in_array($claims['iss'] ?? null, ['accounts.google.com', 'https://accounts.google.com'], true)
            || ($claims['aud'] ?? null) !== $clientId
            || ! is_numeric($claims['exp'] ?? null)
            || (int) $claims['exp'] <= $now
            || ! is_numeric($claims['iat'] ?? null)
            || (int) $claims['iat'] > $now + 60
            || ! is_string($claims['sub'] ?? null)
            || ! is_string($claims['email'] ?? null)
            || ! filter_var($claims['email'], FILTER_VALIDATE_EMAIL)
            || ! in_array($claims['email_verified'] ?? false, [true, 'true'], true)) {
            return $this->reject('claims_validation_failed', [
                'issuer_ok' => in_array($claims['iss'] ?? null, ['accounts.google.com', 'https://accounts.google.com'], true),
                'audience_ok' => ($claims['aud'] ?? null) === $clientId,
                'expiry_ok' => is_numeric($claims['exp'] ?? null) && (int) $claims['exp'] > $now,
                'issued_at_ok' => is_numeric($claims['iat'] ?? null) && (int) $claims['iat'] <= $now + 60,
                'subject_ok' => is_string($claims['sub'] ?? null),
                'email_ok' => is_string($claims['email'] ?? null) && (bool) filter_var($claims['email'], FILTER_VALIDATE_EMAIL),
                'email_verified' => $claims['email_verified'] ?? false,
            ]);
        }

        return $claims;
    }

    private function signingKey(string $keyId): ?string
    {
        if ($keyId === '') {
            return null;
        }

        try {
            $keys = Cache::remember('google:signing-certificates', 3600, function (): array {
                return Http::timeout(5)->get('https://www.googleapis.com/oauth2/v3/certs')->throw()->json('keys', []);
            });
        } catch (Throwable $exception) {
            Log::warning('Google signing certificate request failed.', ['exception' => $exception::class]);

            return null;
        }

        foreach ($keys as $key) {
            if (($key['kid'] ?? null) !== $keyId) {
                continue;
            }

            if (isset($key['x5c'][0])) {
                return "-----BEGIN CERTIFICATE-----\n".chunk_split($key['x5c'][0], 64, "\n")."-----END CERTIFICATE-----\n";
            }

            if (($key['kty'] ?? null) === 'RSA' && isset($key['n'], $key['e'])) {
                return $this->rsaPublicKeyPem($key['n'], $key['e']);
            }
        }

        Log::warning('Google signing certificate key ID was not found.', ['kid' => $keyId]);

        return null;
    }

    private function rsaPublicKeyPem(string $modulus, string $exponent): ?string
    {
        $modulusBytes = $this->decodeBytes($modulus);
        $exponentBytes = $this->decodeBytes($exponent);
        if ($modulusBytes === null || $exponentBytes === null) {
            return null;
        }

        $rsaKey = $this->derSequence($this->derInteger($modulusBytes).$this->derInteger($exponentBytes));
        $algorithm = hex2bin('300d06092a864886f70d0101010500');
        $bitString = "\x03".$this->derLength(strlen($rsaKey) + 1)."\x00".$rsaKey;
        $subjectPublicKeyInfo = $this->derSequence($algorithm.$bitString);

        return "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($subjectPublicKeyInfo), 64, "\n")."-----END PUBLIC KEY-----\n";
    }

    private function derInteger(string $value): string
    {
        if ((ord($value[0]) & 0x80) !== 0) {
            $value = "\x00".$value;
        }

        return "\x02".$this->derLength(strlen($value)).$value;
    }

    private function derSequence(string $value): string
    {
        return "\x30".$this->derLength(strlen($value)).$value;
    }

    private function derLength(int $length): string
    {
        if ($length < 128) {
            return chr($length);
        }

        $encoded = ltrim(pack('N', $length), "\x00");

        return chr(0x80 | strlen($encoded)).$encoded;
    }

    /** @param array<string, mixed> $context */
    private function reject(string $reason, array $context = []): null
    {
        Log::warning('Google ID token verification failed.', ['reason' => $reason] + $context);

        return null;
    }

    /** @return array<string, mixed>|null */
    private function decode(string $value): ?array
    {
        $decoded = $this->decodeBytes($value);
        if ($decoded === null) {
            return null;
        }

        $json = json_decode($decoded, true);

        return is_array($json) ? $json : null;
    }

    private function decodeBytes(string $value): ?string
    {
        $decoded = base64_decode(strtr($value, '-_', '+/').str_repeat('=', (4 - strlen($value) % 4) % 4), true);

        return $decoded === false ? null : $decoded;
    }
}
