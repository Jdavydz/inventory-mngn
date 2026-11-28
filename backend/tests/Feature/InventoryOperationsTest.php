<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\Product;
use App\Models\StockItem;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class InventoryOperationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_barcode_lookup_returns_product_and_location_stock(): void
    {
        [$user, $location, $product] = $this->inventorySetup();
        StockItem::query()->create(['product_id' => $product->id, 'location_id' => $location->id, 'quantity' => 8]);
        Sanctum::actingAs($user);

        $this->getJson('/api/inventory/barcode?barcode=TEST-001&location_id='.$location->id)
            ->assertOk()->assertJsonPath('data.product.id', $product->id)
            ->assertJsonPath('data.stock.0.quantity', 8);
    }

    public function test_stock_count_applies_variance_and_records_adjustment(): void
    {
        [$user, $location, $product] = $this->inventorySetup();
        $stock = StockItem::query()->create(['product_id' => $product->id, 'location_id' => $location->id, 'quantity' => 8]);
        Sanctum::actingAs($user);

        $countResponse = $this->postJson('/api/inventory/stock-counts', ['location_id' => $location->id])->assertCreated();
        $countId = $countResponse->json('data.id');
        $itemId = $countResponse->json('data.items.0.id');
        $this->patchJson("/api/inventory/stock-counts/{$countId}/items/{$itemId}", ['counted_quantity' => 6])->assertOk();
        $this->postJson("/api/inventory/stock-counts/{$countId}/complete")->assertOk();

        $this->assertSame(6, (int) $stock->fresh()->quantity);
        $this->assertDatabaseHas('stock_adjustments', ['stock_item_id' => $stock->id, 'quantity_delta' => -2]);
    }

    public function test_service_ticket_can_be_opened_and_moved_through_workflow(): void
    {
        [$user, $location] = $this->inventorySetup();
        Sanctum::actingAs($user);
        $response = $this->postJson('/api/service-orders', [
            'locationId' => $location->id, 'serialNumber' => 'DEVICE-44',
            'issueDescription' => 'Device will not power on', 'estimatedCost' => 120,
        ])->assertCreated()->assertJsonPath('data.status', 'intake');

        $id = $response->json('data.id');
        $this->patchJson("/api/service-orders/{$id}", ['status' => 'ready_for_pickup', 'diagnosis' => 'Replace power board'])
            ->assertOk()->assertJsonPath('data.diagnosis', 'Replace power board');
        $this->assertDatabaseHas('service_orders', ['id' => $id, 'status' => 'ready_for_pickup']);
    }

    public function test_import_preview_marks_duplicate_rows_and_import_can_be_undone(): void
    {
        [$user, $location] = $this->inventorySetup();
        Sanctum::actingAs($user);
        $rows = [
            ['name' => 'Bulk Item A', 'sku' => 'BULK-001', 'category' => 'General', 'unit' => 'Piece', 'opening_stock' => '4'],
            ['name' => 'Duplicate Item', 'sku' => 'BULK-001', 'category' => 'General', 'unit' => 'Piece'],
        ];
        $this->postJson('/api/inventory/import', ['type' => 'products', 'rows' => $rows, 'location_id' => $location->id, 'preview' => true])
            ->assertOk()->assertJsonPath('data.valid', 1)->assertJsonPath('data.duplicates', 1)->assertJsonPath('data.duplicateRows.0.row', 2);

        $batchId = $this->postJson('/api/inventory/import', ['type' => 'products', 'rows' => $rows, 'location_id' => $location->id])
            ->assertCreated()->assertJsonPath('data.created', 1)->json('data.batchId');
        $product = Product::query()->where('sku', 'BULK-001')->firstOrFail();
        $this->deleteJson("/api/inventory/import-batches/{$batchId}")->assertOk();
        $this->assertDatabaseMissing('products', ['id' => $product->id]);
        $this->assertDatabaseHas('import_batches', ['id' => $batchId]);
    }

    private function inventorySetup(): array
    {
        $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $location = Location::query()->create(['name' => 'Main Branch', 'type' => 'shop', 'is_active' => true]);
        $product = Product::query()->create([
            'name' => 'Test item', 'sku' => 'TEST-001', 'category' => 'General', 'unit' => 'Piece',
            'cost_price' => 2, 'selling_price' => 5, 'reorder_level' => 2, 'is_active' => true,
        ]);

        return [$user, $location, $product];
    }
}
