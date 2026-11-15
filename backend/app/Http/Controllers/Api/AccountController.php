<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AccountResource;
use App\Models\Account;
use App\Services\AccountingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

class AccountController extends Controller {
    public function index( AccountingService $accountingService ): AnonymousResourceCollection {
        $accountingService->ensureDefaultAccounts();

        return AccountResource::collection(
            Account::query()->with( 'parent' )->orderBy( 'code' )->get()
        );
    }

    public function store( Request $request, AccountingService $accountingService ): JsonResponse {
        $accountingService->ensureDefaultAccounts();

        $data = $request->validate( [
            'code' => 'required|string|max:20|unique:accounts,code',
            'name' => 'required|string|max:150',
            'type' => 'required|in:asset,liability,equity,income,expense',
            'category' => 'nullable|string|max:100',
            'parentId' => 'nullable|exists:accounts,id',
            'description' => 'nullable|string|max:500',
            'isActive' => 'sometimes|boolean',
        ] );

        $account = Account::create( [
            'code' => $data[ 'code' ],
            'name' => $data[ 'name' ],
            'type' => $data[ 'type' ],
            'category' => $data[ 'category' ] ?? null,
            'parent_id' => $data[ 'parentId' ] ?? null,
            'description' => $data[ 'description' ] ?? null,
            'is_active' => $data[ 'isActive' ] ?? true,
        ] )->load( 'parent' );

        return response()->json( new AccountResource( $account ), 201 );
    }

    public function update( Request $request, Account $account ): JsonResponse {
        $data = $request->validate( [
            'code' => [ 'sometimes', 'string', 'max:20', Rule::unique( 'accounts', 'code' )->ignore( $account->id ) ],
            'name' => 'sometimes|string|max:150',
            'type' => 'sometimes|in:asset,liability,equity,income,expense',
            'category' => 'nullable|string|max:100',
            'parentId' => 'nullable|exists:accounts,id',
            'description' => 'nullable|string|max:500',
            'isActive' => 'sometimes|boolean',
        ] );

        $account->update( [
            'code' => $data[ 'code' ] ?? $account->code,
            'name' => $data[ 'name' ] ?? $account->name,
            'type' => $data[ 'type' ] ?? $account->type,
            'category' => array_key_exists( 'category', $data ) ? $data[ 'category' ] : $account->category,
            'parent_id' => array_key_exists( 'parentId', $data ) ? $data[ 'parentId' ] : $account->parent_id,
            'description' => array_key_exists( 'description', $data ) ? $data[ 'description' ] : $account->description,
            'is_active' => $data[ 'isActive' ] ?? $account->is_active,
        ] );

        return response()->json( new AccountResource( $account->load( 'parent' ) ) );
    }
}