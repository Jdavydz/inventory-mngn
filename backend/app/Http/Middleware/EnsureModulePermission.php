<?php

namespace App\Http\Middleware;

use App\Models\Location;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModulePermission
{
    public function handle(Request $request, Closure $next): Response
    {
        $path = trim($request->path(), '/');
        if (! $request->user()->is_active) {
            return response()->json(['message' => 'Your account is inactive.'], 403);
        }
        if (str_starts_with($path, 'api/auth/')) {
            return $next($request);
        }
        $module = match (true) {
            str_starts_with($path, 'api/dashboard') => 'dashboard',
            str_starts_with($path, 'api/products'), str_starts_with($path, 'api/stock'), str_starts_with($path, 'api/inventory'), str_starts_with($path, 'api/service-orders') => 'inventory',
            str_starts_with($path, 'api/sales') => 'sales',
            str_starts_with($path, 'api/purchases') => 'purchases',
            str_starts_with($path, 'api/transfers') => 'transfers',
            str_starts_with($path, 'api/customers') => 'customers',
            str_starts_with($path, 'api/suppliers') => 'suppliers',
            str_starts_with($path, 'api/cash') => 'cash',
            str_starts_with($path, 'api/expenses') => 'expenses',
            str_starts_with($path, 'api/accounting'), str_starts_with($path, 'api/approvals'),
            str_starts_with($path, 'api/credit-notes'), str_starts_with($path, 'api/debit-notes') => 'reports',
            str_starts_with($path, 'api/users'), str_starts_with($path, 'api/invitations') => 'users',
            str_starts_with($path, 'api/locations'), str_starts_with($path, 'api/settings') => 'settings',
            default => null,
        };

        if ($module === null) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $action = match ($request->method()) {
            'GET', 'HEAD' => 'view',
            'POST' => 'add',
            'PUT', 'PATCH' => 'edit',
            'DELETE' => 'delete',
            default => null,
        };

        if ($action === null || ! $request->user()->canAccessModule($module, $action)) {
            return response()->json(['message' => 'You do not have permission to perform this action.'], 403);
        }

        $user = $request->user();
        if (($module === 'users' || ($module === 'settings' && str_starts_with($path, 'api/locations'))) && ! $user->hasFullAccess()) {
            return response()->json(['message' => 'Administrator access is required for this action.'], 403);
        }

        if (! $user->hasFullAccess()) {
            foreach (['locationId', 'location_id', 'fromLocationId', 'toLocationId'] as $field) {
                if ($request->filled($field) && ! $user->canAccessLocation($request->input($field))) {
                    return response()->json(['message' => 'You cannot access that location.'], 403);
                }
            }

            foreach ($request->route()?->parameters() ?? [] as $parameter) {
                if (is_object($parameter) && isset($parameter->location_id) && ! $user->canAccessLocation($parameter->location_id)) {
                    return response()->json(['message' => 'You cannot access this record.'], 403);
                }
                if (is_object($parameter)) {
                    foreach (['from_location_id', 'to_location_id'] as $locationField) {
                        if (isset($parameter->{$locationField}) && ! $user->canAccessLocation($parameter->{$locationField})) {
                            return response()->json(['message' => 'You cannot access this record.'], 403);
                        }
                    }
                }
                if ($module === 'settings' && $parameter instanceof Location && ! $user->canAccessLocation($parameter->id)) {
                    return response()->json(['message' => 'You cannot access this location.'], 403);
                }
            }
        }

        return $next($request);
    }
}
