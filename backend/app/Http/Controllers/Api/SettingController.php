<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    /** Keys that are global ( not tied to a specific user ). */
    private const GLOBAL_KEYS = ['general'];

    /** Keys that are stored per authenticated user. */
    private const USER_KEYS = ['notifications', 'appearance', 'security'];

    private const ALL_KEYS = ['general', 'notifications', 'appearance', 'security'];

    /**
     * GET /settings
     * Returns all settings relevant to the current user.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $settings = [];

        // Global settings ( user_id = null )
        $globalRows = Setting::whereNull('user_id')
            ->whereIn('key', self::GLOBAL_KEYS)
            ->get()
            ->keyBy('key');

        foreach (self::GLOBAL_KEYS as $key) {
            $settings[$key] = $globalRows->get($key)?->value ?? null;
        }

        // Per-user settings
        $userRows = Setting::where('user_id', $user->id)
            ->whereIn('key', self::USER_KEYS)
            ->get()
            ->keyBy('key');

        foreach (self::USER_KEYS as $key) {
            $settings[$key] = $userRows->get($key)?->value ?? null;
        }

        return response()->json(['settings' => $settings]);
    }

    /**
     * PUT /settings/ {
    key}
     * Creates or replaces a settings entry for the given key.
     */
    public function update(Request $request, string $key): JsonResponse
    {
        if (! in_array($key, self::ALL_KEYS, true)) {
            return response()->json(['message' => 'Invalid settings key.'], 422);
        }

        if ($key === 'general' && $request->filled('industry')) {
            $request->validate([
                'industry' => 'string|in:general_retail,pharmacy,supermarket,grocery,warehouse,electronics,fashion,hardware,beauty,automotive,food_beverage',
            ]);
        }

        $user = $request->user();
        $userId = in_array($key, self::GLOBAL_KEYS, true) ? null : $user->id;

        $setting = Setting::updateOrCreate(
            ['user_id' => $userId, 'key' => $key],
            ['value' => $request->all()]
        );

        return response()->json(['settings' => $setting->value]);
    }
}
