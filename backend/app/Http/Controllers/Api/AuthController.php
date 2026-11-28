<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Setting;
use App\Models\User;
use App\Services\GoogleIdTokenVerifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    private const INDUSTRY_IDS = [
        'general_retail', 'pharmacy', 'supermarket', 'grocery', 'warehouse',
        'electronics', 'fashion', 'hardware', 'beauty', 'automotive', 'food_beverage',
    ];

    // ── Registration ──────────────────────────────────────────────────────────

    public function register(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email',
            'password' => 'required|min:8|confirmed',
            'industry' => 'nullable|string|in:'.implode(',', self::INDUSTRY_IDS),
        ]);

        $existing = User::where('email', $request->email)->first();

        // Email exists but unverified — resend and redirect
        if ($existing && ! $existing->email_verified_at) {
            $this->sendVerificationEmail($existing);

            return response()->json([
                'needs_verification' => true,
                'email' => $existing->email,
                'message' => 'A verification email has been resent. Please check your inbox.',
            ], 409);
        }

        // Email already registered and verified
        if ($existing) {
            return response()->json([
                'message' => 'The email has already been taken.',
                'errors' => ['email' => ['The email has already been taken.']],
            ], 422);
        }

        if (User::exists()) {
            return response()->json([
                'message' => 'Public registration is closed. Ask an administrator to invite you.',
            ], 403);
        }

        $token = Str::random(64);

        $user = Cache::lock('initial-super-admin-registration', 10)->block(5, function () use ($request, $token) {
            return DB::transaction(function () use ($request, $token) {
                if (User::query()->lockForUpdate()->exists()) {
                    return null;
                }

                return User::create([
                    'name' => $request->name,
                    'email' => $request->email,
                    'password' => $request->password,
                    'role' => 'super_admin',
                    'is_active' => true,
                    'email_verification_token' => $token,
                ]);
            });
        });

        if (! $user) {
            return response()->json([
                'message' => 'Public registration is closed. Ask an administrator to invite you.',
            ], 403);
        }

        $this->saveInitialIndustry($request->input('industry', 'general_retail'));

        $this->sendVerificationEmail($user);

        $response = [
            'needs_verification' => true,
            'email' => $user->email,
            'message' => 'Registration successful. Please verify your email to continue.',
        ];

        // In local dev, expose the verification URL so you don't need a mail server
        if (app()->environment('local')) {
            $frontendUrl = config('app.frontend_url', 'http://localhost:5173');
            $response['dev_verify_url'] = $frontendUrl.'/verify-email?token='.$token;
        }

        return response()->json($response, 201);
    }

    // ── Email verification ────────────────────────────────────────────────────

    public function verifyEmail(Request $request): JsonResponse
    {
        $request->validate(['token' => 'required|string']);

        $user = User::where('email_verification_token', $request->token)->first();

        if (! $user) {
            return response()->json(['message' => 'Invalid or expired verification link.'], 400);
        }

        $user->email_verified_at = now();
        $user->email_verification_token = null;
        $user->save();

        $token = $user->createToken('api-token')->plainTextToken;

        return response()->json([
            'user' => new UserResource($user),
            'token' => $token,
            'message' => 'Email verified successfully.',
        ]);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        $request->validate(['email' => 'required|email']);

        $user = User::where('email', $request->email)->first();

        if (! $user || $user->email_verified_at) {
            // Don't reveal whether email exists; silently succeed
            return response()->json(['message' => 'If that email exists and is unverified, a link has been sent.']);
        }

        $this->sendVerificationEmail($user);

        return response()->json(['message' => 'Verification email resent.']);
    }

    // ── Login ────────────────────────────────────────────────────────────────

    public function google(Request $request, GoogleIdTokenVerifier $verifier): JsonResponse
    {
        $data = $request->validate([
            'credential' => 'required|string|max:10000',
            'industry' => 'nullable|string|in:'.implode(',', self::INDUSTRY_IDS),
        ]);
        if (! config('services.google.client_id')) {
            return response()->json(['message' => 'Google sign-in is not configured.'], 503);
        }

        $claims = $verifier->verify($data['credential']);
        if (! $claims) {
            return response()->json(['message' => 'Google could not verify this sign-in. Please try again.'], 401);
        }

        $email = strtolower($claims['email']);
        $domain = strtolower(substr(strrchr($email, '@') ?: '', 1));
        $hostedDomain = strtolower((string) ($claims['hd'] ?? ''));
        $emailIsGoogleVerified = str_ends_with($email, '@gmail.com') || ($hostedDomain !== '' && $hostedDomain === $domain);
        $user = User::query()->where('google_id', $claims['sub'])->first();

        if (! $user) {
            $user = User::query()->where('email', $email)->first();
            if (! $emailIsGoogleVerified) {
                return response()->json(['message' => 'Use your password to sign in with this email address.'], 403);
            }
            if ($user && $user->google_id && $user->google_id !== $claims['sub']) {
                return response()->json(['message' => 'This account is linked to a different Google account.'], 409);
            }
            if (! $user && User::query()->exists()) {
                return response()->json(['message' => 'Public registration is closed. Ask an administrator for an invitation.'], 403);
            }

            $user = DB::transaction(function () use ($claims, $email) {
                $existingByGoogle = User::query()->where('google_id', $claims['sub'])->lockForUpdate()->first();
                if ($existingByGoogle) {
                    return $existingByGoogle;
                }

                $existingByEmail = User::query()->where('email', $email)->lockForUpdate()->first();
                if ($existingByEmail) {
                    return $existingByEmail;
                }

                if (User::query()->lockForUpdate()->exists()) {
                    return null;
                }

                return User::query()->create([
                    'name' => trim((string) ($claims['name'] ?? '')) ?: $email,
                    'email' => $email,
                    'password' => Str::random(64),
                    'google_id' => $claims['sub'],
                    'role' => 'super_admin',
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]);
            });

            if (! $user) {
                return response()->json(['message' => 'Public registration is closed. Ask an administrator for an invitation.'], 403);
            }

            if ($user->google_id && $user->google_id !== $claims['sub']) {
                return response()->json(['message' => 'This account is linked to a different Google account.'], 409);
            }

            $user->forceFill([
                'google_id' => $claims['sub'],
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'Your account is inactive.'], 403);
        }

        if ($user->wasRecentlyCreated) {
            $this->saveInitialIndustry($data['industry'] ?? 'general_retail');
        }

        $user->update(['last_login_at' => now()]);

        return response()->json([
            'user' => new UserResource($user),
            'token' => $user->createToken('api-token')->plainTextToken,
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        $user = User::where('email', $request->email)->first();

        if (! $user || ! Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if (! $user->email_verified_at) {
            return response()->json([
                'message' => 'Please verify your email address before logging in.',
                'needs_verification' => true,
                'email' => $user->email,
            ], 403);
        }

        if (! $user->is_active) {
            return response()->json(['message' => 'Your account is inactive.'], 403);
        }

        $user->update(['last_login_at' => now()]);
        $token = $user->createToken('api-token')->plainTextToken;

        return response()->json([
            'user' => new UserResource($user),
            'token' => $token,
        ]);
    }

    // ── Password reset ────────────────────────────────────────────────────────

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->validate(['email' => 'required|email']);

        Password::sendResetLink($request->only('email'));

        // Always respond the same to prevent email enumeration
        return response()->json([
            'message' => 'If that email exists, a password reset link has been sent.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'token' => 'required',
            'email' => 'required|email',
            'password' => 'required|min:8|confirmed',
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill(['password' => $password])->save();
                $user->tokens()->delete();
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json(['message' => __($status)], 400);
        }

        $user = User::where('email', $request->email)->first();
        $token = $user->createToken('api-token')->plainTextToken;

        return response()->json([
            'user' => new UserResource($user),
            'token' => $token,
            'message' => 'Password reset successfully.',
        ]);
    }

    // ── Authenticated endpoints ───────────────────────────────────────────────

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out successfully.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => new UserResource($request->user())]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'phone' => 'sometimes|nullable|string|max:20',
            'avatar' => 'sometimes|nullable|string',
        ]);

        $user->update($data);

        return response()->json(['user' => new UserResource($user)]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => 'required',
            'password' => 'required|min:8|confirmed',
        ]);

        if (! Hash::check($request->current_password, $request->user()->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Current password is incorrect.'],
            ]);
        }

        $request->user()->update(['password' => $request->password]);

        return response()->json(['message' => 'Password changed successfully.']);
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private function sendVerificationEmail(User $user): void
    {
        if (! $user->email_verification_token) {
            $user->email_verification_token = Str::random(64);
            $user->save();
        }

        $frontendUrl = config('app.frontend_url', 'http://localhost:5173');
        $verifyUrl = $frontendUrl.'/verify-email?token='.$user->email_verification_token;
        $name = $user->name;
        $applicationName = config('app.name') === 'Laravel' ? 'Inventory & Operations' : config('app.name');

        Mail::html(
            "<div style='font-family:sans-serif;max-width:520px;margin:0 auto;padding:32px;'>
                <h2 style='color:#0c7b72;'>{$applicationName} — Verify your email</h2>
                <p>Hello {$name},</p>
                <p>Thanks for registering! Click the button below to verify your email address:</p>
                <p style='margin:24px 0;'>
                    <a href='{$verifyUrl}'
                       style='background:#0c7b72;color:#fff;padding:14px 28px;border-radius:8px;
                              text-decoration:none;font-weight:600;display:inline-block;'>
                        Verify Email Address
                    </a>
                </p>
                <p style='color:#6b7280;font-size:13px;'>Or copy this link:<br>
                    <a href='{$verifyUrl}' style='color:#0c7b72;word-break:break-all;'>{$verifyUrl}</a>
                </p>
                <p style='color:#9ca3af;font-size:12px;margin-top:24px;'>
                    This link expires in 24 hours. If you did not create an account, ignore this email.
                </p>
            </div>",
            fn ($msg) => $msg->to($user->email, $user->name)
                ->subject("Verify your email — {$applicationName}")
        );
    }

    private function saveInitialIndustry(string $industry): void
    {
        $setting = Setting::query()->whereNull('user_id')->where('key', 'general')->first();
        $generalSettings = $setting?->value ?? [];
        $generalSettings['industry'] = $industry;

        Setting::query()->updateOrCreate(
            ['user_id' => null, 'key' => 'general'],
            ['value' => $generalSettings],
        );
    }
}
