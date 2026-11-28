<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\UserInvitationMail;
use App\Models\User;
use App\Models\UserInvitation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class InvitationController extends Controller
{
    /**
     * Create and return an invitation link (admin only).
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => 'required|email|unique:users,email',
            'name' => 'nullable|string|max:255',
            'role' => 'required|in:super_admin,administrator,cashier,store_keeper',
        ]);

        if ($data['role'] === 'super_admin' && $request->user()->role !== 'super_admin') {
            return response()->json(['message' => 'Only a super administrator can invite another super administrator.'], 403);
        }

        // Invalidate any previous pending invite for the same email
        UserInvitation::where('email', $data['email'])
            ->whereNull('accepted_at')
            ->delete();

        $invitation = UserInvitation::create([
            'token' => Str::random(48),
            'email' => $data['email'],
            'name' => $data['name'] ?? null,
            'role' => $data['role'],
            'invited_by' => $request->user()->id,
            'expires_at' => now()->addDays(7),
        ]);

        $inviteUrl = rtrim(config('app.frontend_url', 'http://localhost:5173'), '/')
                     .'/invite/'.$invitation->token;

        Mail::to($invitation->email)->send(new UserInvitationMail(
            inviteUrl: $inviteUrl,
            inviteeName: $invitation->name ?? '',
            inviterName: $request->user()->name,
            role: $invitation->role,
            expiresAt: $invitation->expires_at,
        ));

        return response()->json([
            'token' => $invitation->token,
            'email' => $invitation->email,
            'role' => $invitation->role,
            'expires_at' => $invitation->expires_at,
            'invite_url' => $inviteUrl,
        ], 201);
    }

    /**
     * Validate a token and return invite details (public).
     */
    public function show(string $token): JsonResponse
    {
        $invitation = UserInvitation::where('token', $token)->first();

        if (! $invitation) {
            return response()->json(['message' => 'Invitation not found.'], 404);
        }

        if (! $invitation->isPending()) {
            $reason = $invitation->accepted_at ? 'already accepted' : 'expired';

            return response()->json(['message' => "This invitation has been {$reason}."], 410);
        }

        return response()->json([
            'email' => $invitation->email,
            'name' => $invitation->name,
            'role' => $invitation->role,
            'invited_by' => $invitation->inviter->name ?? 'Admin',
            'expires_at' => $invitation->expires_at,
        ]);
    }

    /**
     * Accept the invitation and create the user account (public).
     */
    public function accept(Request $request, string $token): JsonResponse
    {
        $invitation = UserInvitation::where('token', $token)->first();

        if (! $invitation || ! $invitation->isPending()) {
            return response()->json(['message' => 'Invalid or expired invitation.'], 410);
        }

        if ($invitation->role === 'super_admin' && $invitation->inviter?->role !== 'super_admin') {
            return response()->json(['message' => 'This invitation is no longer valid.'], 410);
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'password' => 'required|min:8|confirmed',
        ]);

        // Check email not already taken (edge case)
        if (User::where('email', $invitation->email)->exists()) {
            return response()->json(['message' => 'An account with this email already exists.'], 409);
        }

        $user = User::create([
            'name' => $data['name'],
            'email' => $invitation->email,
            'password' => $data['password'],
            'role' => $invitation->role,
            'is_active' => true,
        ]);

        $invitation->update(['accepted_at' => now()]);

        $apiToken = $user->createToken('api-token')->plainTextToken;

        return response()->json([
            'user' => new UserResource($user),
            'token' => $apiToken,
        ], 201);
    }

    /**
     * List pending invitations sent by current user's account (admin).
     */
    public function index(Request $request): JsonResponse
    {
        $query = UserInvitation::with('inviter')
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at');
        $invitations = $request->filled('per_page')
            ? $query->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->get();
        $mapInvitation = fn ($i) => [
            'id' => $i->id,
            'email' => $i->email,
            'name' => $i->name,
            'role' => $i->role,
            'invited_by' => $i->inviter->name ?? 'Admin',
            'expires_at' => $i->expires_at,
            'invite_url' => rtrim(config('app.frontend_url', 'http://localhost:5173'), '/')
                            .'/invite/'.$i->token,
        ];
        if ($request->filled('per_page')) {
            $invitations->through($mapInvitation);
        } else {
            $invitations = $invitations->map($mapInvitation);
        }

        return response()->json($invitations);
    }
}
