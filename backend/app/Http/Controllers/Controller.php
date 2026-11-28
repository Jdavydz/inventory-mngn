<?php

namespace App\Http\Controllers;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

abstract class Controller
{
    protected function resourceCollection(Request $request, Builder $query, string $resourceClass): AnonymousResourceCollection
    {
        $results = $request->filled('per_page')
            ? $query->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->get();

        return $resourceClass::collection($results);
    }
}
