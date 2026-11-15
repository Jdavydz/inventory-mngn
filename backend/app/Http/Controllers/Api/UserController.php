<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class UserController extends Controller {
    public function index(Request $request): AnonymousResourceCollection {
        $query = User::query();

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('role')) {
            $query->where('role', $request->role);
        }

        return UserResource::collection($query->orderBy('name')->get());
    }

    public function store( Request $request ): JsonResponse {
        $data = $request->validate( [
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users',
            'password' => 'required|min:8',
            'role' => 'required|in:super_admin,administrator,cashier,store_keeper',
            'phone' => 'nullable|string|max:20',
            'location' => 'nullable|string|max:255',
            'location_id' => 'nullable|exists:locations,id',
            'permissions' => 'nullable|array',
            'is_active' => 'boolean',
        ] );

        $user = User::create( $data );

        return response()->json( new UserResource( $user ), 201 );
    }

    public function show( User $user ): JsonResponse {
        return response()->json( new UserResource( $user ) );
    }

    public function update( Request $request, User $user ): JsonResponse {
        $data = $request->validate( [
            'name' => 'sometimes|string|max:255',
            'email' => 'sometimes|email|unique:users,email,'.$user->id,
            'password' => 'sometimes|min:8',
            'role' => 'sometimes|in:super_admin,administrator,cashier,store_keeper',
            'phone' => 'nullable|string|max:20',
            'location' => 'nullable|string|max:255',
            'location_id' => 'nullable|exists:locations,id',
            'permissions' => 'nullable|array',
            'is_active' => 'boolean',
        ] );

        $user->update( $data );

        return response()->json( new UserResource( $user ) );
    }

    public function destroy( User $user ): JsonResponse {
        $user->delete();

        return response()->json( null, 204 );
    }
}
