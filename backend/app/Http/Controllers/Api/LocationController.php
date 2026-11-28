<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\LocationResource;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class LocationController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Location::orderBy('name');
        if (! $request->user()->hasFullAccess()) {
            $query->whereKey($request->user()->location_id);
        }

        return LocationResource::collection($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|in:warehouse,shop',
            'address' => 'nullable|string|max:500',
            'manager' => 'nullable|string|max:255',
            'is_active' => 'boolean',
        ]);

        $location = Location::create($data);

        return response()->json(new LocationResource($location), 201);
    }

    public function show(Location $location): JsonResponse
    {
        return response()->json(new LocationResource($location));
    }

    public function update(Request $request, Location $location): JsonResponse
    {
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'type' => 'sometimes|in:warehouse,shop',
            'address' => 'nullable|string|max:500',
            'manager' => 'nullable|string|max:255',
            'is_active' => 'boolean',
        ]);

        $location->update($data);

        return response()->json(new LocationResource($location));
    }

    public function destroy(Location $location): JsonResponse
    {
        $location->delete();

        return response()->json(null, 204);
    }
}
