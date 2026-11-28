<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Sale;
use App\Models\StockAdjustment;
use App\Models\StockCount;
use App\Models\StockCountItem;
use App\Models\StockItem;
use App\Models\Supplier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class InventoryOperationsController extends Controller
{
    public function variants(Request $request, Product $product): JsonResponse
    {
        return response()->json(['data' => $product->variants()->where('is_active', true)->orderBy('name')->get()]);
    }

    public function storeVariant(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'sku' => 'required|string|max:100|unique:product_variants,sku',
            'barcode' => 'nullable|string|max:100|unique:product_variants,barcode',
            'attributes' => 'nullable|array',
            'costPrice' => 'nullable|numeric|min:0',
            'sellingPrice' => 'required|numeric|min:0',
            'reorderLevel' => 'nullable|numeric|min:0',
            'locationId' => 'nullable|exists:locations,id',
            'openingStock' => 'nullable|integer|min:0',
        ]);
        if (isset($data['locationId'])) {
            abort_unless($request->user()->canAccessLocation($data['locationId']), 403);
        }
        $variant = $product->variants()->create([
            'name' => $data['name'],
            'sku' => $data['sku'],
            'barcode' => $data['barcode'] ?? null,
            'attributes' => $data['attributes'] ?? null,
            'cost_price' => $data['costPrice'] ?? $product->cost_price,
            'selling_price' => $data['sellingPrice'],
            'reorder_level' => $data['reorderLevel'] ?? $product->reorder_level,
        ]);
        if (isset($data['locationId']) && ($data['openingStock'] ?? 0) > 0) {
            StockItem::query()->create([
                'product_id' => $product->id,
                'product_variant_id' => $variant->id,
                'location_id' => $data['locationId'],
                'quantity' => $data['openingStock'],
            ]);
        }

        return response()->json(['data' => $variant], 201);
    }

    public function barcode(Request $request): JsonResponse
    {
        $data = $request->validate([
            'barcode' => 'required|string|max:100',
            'location_id' => 'nullable|exists:locations,id',
        ]);
        $locationId = $data['location_id'] ?? $request->user()->location_id;
        $product = Product::query()->where('barcode', $data['barcode'])->first();
        $variant = ProductVariant::query()->with('product')->where('barcode', $data['barcode'])->first();
        if (! $product && ! $variant) {
            $product = Product::query()->where('sku', $data['barcode'])->first();
            $variant = ProductVariant::query()->with('product')->where('sku', $data['barcode'])->first();
        }
        $product ??= $variant?->product;
        if (! $product) {
            return response()->json(['message' => 'No product or variant matches this barcode or SKU.'], 404);
        }
        $stockQuery = StockItem::query()->with('location')->where('product_id', $product->id)->when($variant, fn ($query) => $query->where('product_variant_id', $variant->id), fn ($query) => $query->whereNull('product_variant_id'));
        if ($locationId) {
            $stockQuery->where('location_id', $locationId);
        }
        $stock = $stockQuery->with('location')->get();

        return response()->json(['data' => [
            'product' => $product,
            'variant' => $variant,
            'stock' => $stock,
            'sellingPrice' => $variant?->selling_price ?? $product->selling_price,
        ]]);
    }

    public function counts(Request $request): JsonResponse
    {
        $query = StockCount::with(['items.stockItem.product', 'items.stockItem.variant', 'items.stockItem.location'])->latest();
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        } elseif ($request->filled('location_id')) {
            $query->where('location_id', $request->integer('location_id'));
        }
        $counts = $request->filled('per_page')
            ? $query->paginate(min(100, max(1, $request->integer('per_page'))))
            : $query->limit(100)->get();

        return response()->json($counts);
    }

    public function createCount(Request $request): JsonResponse
    {
        $data = $request->validate([
            'location_id' => 'required|exists:locations,id',
            'notes' => 'nullable|string|max:1000',
        ]);
        abort_unless($request->user()->canAccessLocation($data['location_id']), 403);

        $count = DB::transaction(function () use ($data, $request): StockCount {
            $count = StockCount::query()->create([
                'reference' => 'CNT-'.Str::upper(Str::random(10)),
                'location_id' => $data['location_id'],
                'created_by_id' => $request->user()->id,
                'notes' => $data['notes'] ?? null,
            ]);
            StockItem::query()->where('location_id', $data['location_id'])->get()->each(function (StockItem $stock) use ($count): void {
                $count->items()->create(['stock_item_id' => $stock->id, 'expected_quantity' => $stock->quantity]);
            });

            return $count->load('items.stockItem.product', 'items.stockItem.variant');
        });

        return response()->json(['data' => $count], 201);
    }

    public function recordCount(Request $request, StockCount $stockCount, StockCountItem $item): JsonResponse
    {
        abort_unless((int) $item->stock_count_id === (int) $stockCount->id, 404);
        abort_unless($request->user()->canAccessLocation($stockCount->location_id), 403);
        abort_unless($stockCount->status === 'in_progress', 422, 'This stock count is already completed.');
        $data = $request->validate(['counted_quantity' => 'required|integer|min:0', 'note' => 'nullable|string|max:500']);
        $item->update($data + ['counted_by_id' => $request->user()->id]);

        return response()->json(['data' => $item->fresh('stockItem.product', 'stockItem.variant')]);
    }

    public function completeCount(Request $request, StockCount $stockCount): JsonResponse
    {
        abort_unless($request->user()->canAccessLocation($stockCount->location_id), 403);
        if ($stockCount->status !== 'in_progress') {
            return response()->json(['message' => 'This stock count is already completed.'], 422);
        }

        DB::transaction(function () use ($request, $stockCount): void {
            $items = $stockCount->items()->with('stockItem')->lockForUpdate()->get();
            if ($items->contains(fn (StockCountItem $item): bool => $item->counted_quantity === null)) {
                abort(422, 'Record a quantity for every line before completing this stock count.');
            }
            foreach ($items as $item) {
                $stock = StockItem::query()->lockForUpdate()->findOrFail($item->stock_item_id);
                $before = (int) $stock->quantity;
                $after = (int) $item->counted_quantity;
                if ($before !== $after) {
                    $stock->update(['quantity' => $after]);
                    StockAdjustment::query()->create([
                        'stock_item_id' => $stock->id,
                        'product_id' => $stock->product_id,
                        'location_id' => $stock->location_id,
                        'adjusted_by_id' => $request->user()->id,
                        'quantity_before' => $before,
                        'quantity_after' => $after,
                        'quantity_delta' => $after - $before,
                        'reason' => 'Stock count '.$stockCount->reference.($item->note ? ': '.$item->note : ''),
                    ]);
                }
            }
            $stockCount->update(['status' => 'completed', 'completed_by_id' => $request->user()->id, 'completed_at' => now()]);
        });

        return response()->json(['data' => $stockCount->fresh('items.stockItem.product')]);
    }

    public function reorderSuggestions(Request $request): JsonResponse
    {
        $query = StockItem::query()->with(['product', 'variant', 'location'])->whereHas('product', fn ($builder) => $builder->where('is_active', true));
        if (! $request->user()->hasFullAccess()) {
            $query->where('location_id', $request->user()->location_id);
        } elseif ($request->filled('location_id')) {
            $query->where('location_id', $request->integer('location_id'));
        }
        $rows = $query->get()->map(function (StockItem $stock): array {
            $reorderLevel = (int) ($stock->variant?->reorder_level ?? $stock->product->reorder_level);
            $unitsSold = DB::table('sale_items')->join('sales', 'sales.id', '=', 'sale_items.sale_id')
                ->where('sales.status', 'completed')->where('sales.location_id', $stock->location_id)
                ->where('sale_items.product_id', $stock->product_id)
                ->where('sale_items.product_variant_id', $stock->product_variant_id)
                ->where('sales.created_at', '>=', now()->subDays(30))->sum('sale_items.quantity');
            $dailyVelocity = $unitsSold / 30;
            $target = max($reorderLevel * 2, (int) ceil($dailyVelocity * 14));

            return [
                'stockItemId' => $stock->id,
                'productId' => $stock->product_id,
                'productVariantId' => $stock->product_variant_id,
                'productName' => $stock->product->name,
                'variantName' => $stock->variant?->name,
                'sku' => $stock->variant?->sku ?? $stock->product->sku,
                'barcode' => $stock->variant?->barcode ?? $stock->product->barcode,
                'locationId' => $stock->location_id,
                'locationName' => $stock->location->name,
                'quantity' => $stock->quantity,
                'reorderLevel' => $reorderLevel,
                'unitsSold30Days' => (int) $unitsSold,
                'suggestedQuantity' => max(0, $target - (int) $stock->quantity),
                'estimatedCost' => round(max(0, $target - (int) $stock->quantity) * (float) ($stock->variant?->cost_price ?? $stock->product->cost_price), 2),
            ];
        })->filter(fn (array $item): bool => $item['quantity'] <= $item['reorderLevel'])->values();

        return response()->json(['data' => $rows]);
    }

    public function import(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(['products', 'customers', 'suppliers'])],
            'rows' => 'required|array|min:1|max:5000',
            'rows.*' => 'required|array',
            'location_id' => 'nullable|exists:locations,id',
            'preview' => 'sometimes|boolean',
        ]);
        if (isset($data['location_id'])) {
            abort_unless($request->user()->canAccessLocation($data['location_id']), 403);
        }
        $model = match ($data['type']) {
            'products' => Product::class,
            'customers' => Customer::class,
            'suppliers' => Supplier::class,
        };
        $validRows = [];
        $errors = [];
        $duplicateRows = [];
        $seenIdentifiers = [];
        foreach ($data['rows'] as $index => $row) {
            $normalized = array_change_key_case(array_combine(array_map(fn ($key) => Str::snake($key), array_keys($row)), array_values($row)), CASE_LOWER);
            $required = match ($data['type']) {
                'products' => ['name', 'sku', 'category', 'unit'],
                'customers' => ['name', 'phone'],
                'suppliers' => ['name', 'phone'],
            };
            $missing = array_filter($required, fn ($field) => ! isset($normalized[$field]) || trim((string) $normalized[$field]) === '');
            if ($missing) {
                $errors[] = ['row' => $index + 1, 'message' => 'Missing required fields: '.implode(', ', $missing)];

                continue;
            }
            $identifier = $data['type'] === 'products' ? 'sku' : 'phone';
            $identifierValue = mb_strtolower(trim((string) $normalized[$identifier]));
            $isDuplicateInFile = isset($seenIdentifiers[$identifierValue]);
            $seenIdentifiers[$identifierValue] = true;
            if ($isDuplicateInFile) {
                $duplicateRows[] = ['row' => $index + 1, 'message' => 'Identifier repeats earlier in this CSV.'];
            }
            if ($data['type'] === 'products') {
                foreach (['cost_price', 'selling_price', 'reorder_level', 'opening_stock'] as $numericField) {
                    if (isset($normalized[$numericField]) && (! is_numeric($normalized[$numericField]) || (float) $normalized[$numericField] < 0)) {
                        $errors[] = ['row' => $index + 1, 'message' => "{$numericField} must be a non-negative number"];
                    }
                }
                $existingSku = Product::query()->where('sku', $normalized['sku'])->exists();
                if ($existingSku && ! $isDuplicateInFile) {
                    $duplicateRows[] = ['row' => $index + 1, 'message' => 'SKU already exists in this workspace.'];
                }
                $validRows[] = [
                    'name' => $normalized['name'], 'sku' => $normalized['sku'],
                    'barcode' => $normalized['barcode'] ?? null, 'category' => $normalized['category'],
                    'unit' => $normalized['unit'], 'cost_price' => (float) ($normalized['cost_price'] ?? 0),
                    'selling_price' => (float) ($normalized['selling_price'] ?? 0),
                    'reorder_level' => (int) ($normalized['reorder_level'] ?? 10),
                    'generic_name' => $normalized['generic_name'] ?? null,
                    'manufacturer' => $normalized['manufacturer'] ?? null,
                    'is_active' => true, '_opening_stock' => (int) ($normalized['opening_stock'] ?? 0), '_duplicate' => $existingSku || $isDuplicateInFile,
                ];
            } else {
                $existingRecord = $model::query()->where('phone', $normalized['phone'])->exists();
                if ($existingRecord && ! $isDuplicateInFile) {
                    $duplicateRows[] = ['row' => $index + 1, 'message' => 'Phone number already exists in this workspace.'];
                }
                $validRows[] = $normalized + ['_duplicate' => $existingRecord || $isDuplicateInFile];
            }
        }
        $duplicates = count(array_filter($validRows, fn (array $row): bool => $row['_duplicate']));
        $readyRows = array_values(array_filter($validRows, fn (array $row): bool => ! $row['_duplicate']));
        if ($request->boolean('preview')) {
            return response()->json(['data' => ['valid' => count($readyRows), 'duplicates' => $duplicates, 'duplicateRows' => $duplicateRows, 'errors' => $errors, 'preview' => array_slice($readyRows, 0, 10)]]);
        }
        if ($errors) {
            return response()->json(['message' => 'Fix invalid rows before importing.', 'data' => ['valid' => count($readyRows), 'duplicates' => $duplicates, 'errors' => $errors]], 422);
        }
        $batch = DB::transaction(function () use ($data, $readyRows, $model, $request): array {
            $recordIds = [];
            foreach ($readyRows as $row) {
                unset($row['_duplicate']);
                if ($data['type'] === 'products') {
                    $openingStock = (int) ($row['_opening_stock'] ?? 0);
                    unset($row['_opening_stock']);
                    $product = Product::query()->create($row);
                    $recordIds[] = ['id' => $product->id, 'openingStock' => $openingStock, 'locationId' => $data['location_id'] ?? null];
                    if (isset($data['location_id']) && $openingStock > 0) {
                        StockItem::query()->create(['product_id' => $product->id, 'location_id' => $data['location_id'], 'quantity' => $openingStock]);
                    }
                } else {
                    $record = $model::query()->create(collect($row)->only(['name', 'phone', 'email', 'address', 'contact_person'])->all() + ['is_active' => true]);
                    $recordIds[] = ['id' => $record->id];
                }
            }

            $batchId = DB::table('import_batches')->insertGetId([
                'type' => $data['type'], 'record_ids' => json_encode($recordIds, JSON_THROW_ON_ERROR),
                'created_by_id' => $request->user()->id, 'created_at' => now(), 'updated_at' => now(),
            ]);

            return ['id' => $batchId, 'created' => count($readyRows)];
        });

        return response()->json(['data' => ['batchId' => $batch['id'], 'created' => $batch['created'], 'skippedDuplicates' => $duplicates, 'errors' => []]], 201);
    }

    public function importBatches(Request $request): JsonResponse
    {
        $batches = DB::table('import_batches')->latest()->limit(20)->get()->map(fn ($batch): array => [
            'id' => $batch->id, 'type' => $batch->type, 'created' => count(json_decode($batch->record_ids, true) ?? []),
            'createdAt' => $batch->created_at, 'undoneAt' => $batch->undone_at,
        ]);

        return response()->json(['data' => $batches]);
    }

    public function undoImport(Request $request, int $batch): JsonResponse
    {
        $importBatch = DB::table('import_batches')->where('id', $batch)->first();
        abort_if(! $importBatch, 404);
        if ($importBatch->undone_at) {
            return response()->json(['message' => 'This import batch was already undone.'], 422);
        }
        $records = json_decode($importBatch->record_ids, true) ?? [];
        DB::transaction(function () use ($importBatch, $records, $batch): void {
            foreach ($records as $record) {
                $id = (int) $record['id'];
                if ($importBatch->type === 'products') {
                    if (DB::table('sale_items')->where('product_id', $id)->exists() || DB::table('purchase_items')->where('product_id', $id)->exists() || DB::table('stock_adjustments')->where('product_id', $id)->exists() || DB::table('service_orders')->where('product_id', $id)->exists() || DB::table('product_variants')->where('product_id', $id)->exists()) {
                        abort(409, "Imported product {$id} has since been used and cannot be undone.");
                    }
                    $stockRows = DB::table('stock_items')->where('product_id', $id)->get();
                    $currentOpening = $stockRows->sum('quantity');
                    if ($currentOpening !== (int) ($record['openingStock'] ?? 0)) {
                        abort(409, "Imported product {$id} stock has changed and cannot be undone safely.");
                    }
                    DB::table('stock_items')->where('product_id', $id)->delete();
                    Product::query()->whereKey($id)->delete();
                } elseif ($importBatch->type === 'customers') {
                    if (DB::table('sales')->where('customer_id', $id)->exists() || DB::table('service_orders')->where('customer_id', $id)->exists()) {
                        abort(409, "Imported customer {$id} has since been used and cannot be undone.");
                    }
                    Customer::query()->whereKey($id)->delete();
                } else {
                    if (DB::table('purchases')->where('supplier_id', $id)->exists()) {
                        abort(409, "Imported supplier {$id} has since been used and cannot be undone.");
                    }
                    Supplier::query()->whereKey($id)->delete();
                }
            }
            DB::table('import_batches')->where('id', $batch)->update(['undone_at' => now(), 'updated_at' => now()]);
        });

        return response()->json(['message' => 'Import batch undone.']);
    }

    public function report(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from_date' => 'nullable|date', 'to_date' => 'nullable|date|after_or_equal:from_date',
            'location_id' => 'nullable|exists:locations,id',
        ]);
        $locationId = $data['location_id'] ?? $request->user()->location_id;
        abort_unless($request->user()->hasFullAccess() || $request->user()->canAccessLocation($locationId), 403);
        $from = $data['from_date'] ?? now()->startOfMonth()->toDateString();
        $to = $data['to_date'] ?? now()->toDateString();
        $sales = Sale::query()->where('status', 'completed')->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->when($locationId, fn ($query) => $query->where('location_id', $locationId));
        $revenue = (float) (clone $sales)->sum('total');
        $costOfGoods = (float) DB::table('sale_items')->join('sales', 'sales.id', '=', 'sale_items.sale_id')->join('products', 'products.id', '=', 'sale_items.product_id')->leftJoin('product_variants', 'product_variants.id', '=', 'sale_items.product_variant_id')
            ->where('sales.status', 'completed')->whereBetween(DB::raw('DATE(sales.created_at)'), [$from, $to])
            ->when($locationId, fn ($query) => $query->where('sales.location_id', $locationId))
            ->selectRaw('SUM(sale_items.quantity * COALESCE(product_variants.cost_price, products.unit_cost, products.cost_price)) as cost')->value('cost');
        $stockQuery = StockItem::query()->with(['product', 'variant'])->when($locationId, fn ($query) => $query->where('location_id', $locationId));
        $stock = $stockQuery->get();
        $stockValuation = $stock->sum(fn (StockItem $item): float => (int) $item->quantity * (float) ($item->variant?->cost_price ?? $item->product->unit_cost ?? $item->product->cost_price));
        $categoryPerformance = DB::table('sale_items')->join('sales', 'sales.id', '=', 'sale_items.sale_id')->join('products', 'products.id', '=', 'sale_items.product_id')
            ->where('sales.status', 'completed')->whereBetween(DB::raw('DATE(sales.created_at)'), [$from, $to])
            ->when($locationId, fn ($query) => $query->where('sales.location_id', $locationId))
            ->select('products.category')->selectRaw('SUM(sale_items.quantity) as units_sold, SUM(sale_items.total) as revenue')
            ->groupBy('products.category')->orderByDesc('revenue')->get();
        $aging = $stock->groupBy(fn (StockItem $item): string => $item->updated_at?->lt(now()->subDays(90)) ? '90+ days' : ($item->updated_at?->lt(now()->subDays(60)) ? '61–90 days' : ($item->updated_at?->lt(now()->subDays(30)) ? '31–60 days' : '0–30 days')))
            ->map(fn ($items, $bucket) => ['period' => $bucket, 'units' => $items->sum('quantity'), 'value' => $items->sum(fn (StockItem $item): float => (int) $item->quantity * (float) $item->product->cost_price)])->values();
        $expiry = $stock->filter(fn (StockItem $item): bool => $item->expiry_date !== null && $item->expiry_date->between(now()->toDateString(), now()->addDays(90)->toDateString()))
            ->groupBy(fn (StockItem $item): string => $item->expiry_date->lte(now()->addDays(30)) ? '0–30 days' : '31–90 days')
            ->map(fn ($items, $bucket) => ['period' => $bucket, 'units' => $items->sum('quantity')])->values();

        return response()->json(['data' => [
            'period' => ['from' => $from, 'to' => $to],
            'revenue' => round($revenue, 2), 'costOfGoodsSold' => round($costOfGoods, 2),
            'grossProfit' => round($revenue - $costOfGoods, 2),
            'grossMarginPercent' => $revenue > 0 ? round((($revenue - $costOfGoods) / $revenue) * 100, 1) : 0,
            'stockValuation' => round($stockValuation, 2), 'stockAging' => $aging,
            'categoryPerformance' => $categoryPerformance, 'expiryExposure' => $expiry,
            'deadStock' => $stock->filter(fn (StockItem $item): bool => $item->updated_at?->lt(now()->subDays(90)) ?? false)->count(),
        ]]);
    }
}
