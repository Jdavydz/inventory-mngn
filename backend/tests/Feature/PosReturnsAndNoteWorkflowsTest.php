<?php

namespace Tests\Feature;

use App\Models\CreditNote;
use App\Models\Customer;
use App\Models\DebitNote;
use App\Models\DocumentApproval;
use App\Models\Location;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\StockAdjustment;
use App\Models\StockItem;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PosReturnsAndNoteWorkflowsTest extends TestCase
{
    use RefreshDatabase;

    public function test_pos_return_is_approved_before_stock_and_cash_are_updated(): void
    {
        [$user, $location, $product, $customer, $sale, $saleItem] = $this->saleFixture();
        Sanctum::actingAs($user);

        $response = $this->postJson("/api/sales/{$sale->id}/returns", [
            'refund_method' => 'cash',
            'restock' => true,
            'items' => [['sale_item_id' => $saleItem->id, 'quantity' => 2]],
        ]);

        $response->assertCreated()->assertJsonPath('status', 'pending_approval');
        $note = CreditNote::firstOrFail();
        $this->assertSame(10, (int) StockItem::firstOrFail()->quantity);
        $approval = DocumentApproval::where('document_type', 'credit_note')->where('document_id', $note->id)->firstOrFail();

        $this->patchJson("/api/approvals/{$approval->id}/approve")
            ->assertOk()
            ->assertJsonPath('status', 'approved');

        $this->assertSame(12, (int) StockItem::firstOrFail()->quantity);
        $this->assertSame(40.0, (float) $note->fresh()->total);
        $this->assertDatabaseHas('cash_transactions', [
            'source_type' => 'credit_note_refund',
            'source_id' => $note->id,
            'type' => 'customer_refund',
            'amount' => 40,
        ]);
    }

    public function test_pos_return_cannot_exceed_the_unreturned_sale_quantity(): void
    {
        [$user, , , , $sale, $saleItem] = $this->saleFixture();
        Sanctum::actingAs($user);

        $this->postJson("/api/sales/{$sale->id}/returns", [
            'refund_method' => 'store_credit',
            'items' => [['sale_item_id' => $saleItem->id, 'quantity' => 6]],
        ])->assertUnprocessable();

        $this->assertDatabaseCount('credit_notes', 0);
    }

    public function test_pos_return_requires_a_customer_for_walk_in_sales(): void
    {
        [$user, $location, $product] = $this->saleFixture();
        $walkInSale = Sale::create([
            'invoice_number' => 'INV-WALKIN-1',
            'location_id' => $location->id,
            'sold_by_id' => $user->id,
            'subtotal' => 20,
            'total' => 20,
            'amount_paid' => 20,
            'payment_method' => 'cash',
            'status' => 'completed',
        ]);
        $walkInItem = SaleItem::create([
            'sale_id' => $walkInSale->id,
            'product_id' => $product->id,
            'quantity' => 1,
            'unit_price' => 20,
            'discount' => 0,
            'total' => 20,
        ]);
        Sanctum::actingAs($user);

        $this->postJson("/api/sales/{$walkInSale->id}/returns", [
            'refund_method' => 'cash',
            'items' => [['sale_item_id' => $walkInItem->id, 'quantity' => 1]],
        ])->assertUnprocessable()->assertJsonPath('message', 'Select the customer from the original sale to issue this return.');
    }

    public function test_supplier_return_is_checked_against_received_quantity_and_reduces_stock_on_approval(): void
    {
        [$user, $location, $product] = $this->saleFixture();
        $supplier = Supplier::create(['name' => 'Test Supplier', 'phone' => '555-0100', 'is_active' => true]);
        $purchase = Purchase::create([
            'po_number' => 'PO-RETURN-1',
            'supplier_id' => $supplier->id,
            'location_id' => $location->id,
            'subtotal' => 80,
            'total' => 80,
            'status' => 'received',
        ]);
        $purchaseItem = PurchaseItem::create([
            'purchase_id' => $purchase->id,
            'product_id' => $product->id,
            'quantity' => 4,
            'received_quantity' => 4,
            'unit_cost' => 20,
            'total' => 80,
        ]);
        Sanctum::actingAs($user);

        $this->postJson('/api/debit-notes', [
            'purchase_id' => $purchase->id,
            'supplier_id' => $supplier->id,
            'location_id' => $location->id,
            'issue_date' => now()->toDateString(),
            'reason' => 'return',
            'items' => [[
                'purchase_item_id' => $purchaseItem->id,
                'product_id' => $product->id,
                'description' => $product->name,
                'quantity' => 2,
                'unit_cost' => 20,
            ]],
        ])->assertCreated();

        $note = DebitNote::firstOrFail();
        $this->assertSame(10, (int) StockItem::firstOrFail()->quantity);
        $this->patchJson("/api/debit-notes/{$note->id}/approve")->assertOk();
        $this->assertSame(8, (int) StockItem::firstOrFail()->quantity);
        $this->assertSame('approved', $note->fresh()->status);
    }

    public function test_credit_and_debit_note_indexes_support_server_pagination(): void
    {
        [$user, $location, , $customer] = $this->saleFixture();
        Sanctum::actingAs($user);
        CreditNote::create([
            'credit_note_number' => 'CN-PAGE-1',
            'customer_id' => $customer->id,
            'location_id' => $location->id,
            'issued_by_id' => $user->id,
            'issue_date' => now()->toDateString(),
            'subtotal' => 10,
            'total' => 10,
            'reason' => 'other',
            'status' => 'approved',
        ]);

        $this->getJson('/api/credit-notes?per_page=1&page=1')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.creditNoteNumber', 'CN-PAGE-1');
    }

    public function test_inventory_indexes_support_server_pagination(): void
    {
        [$user, $location, $product] = $this->saleFixture();
        $secondProduct = Product::create([
            'name' => 'Another Product',
            'sku' => 'SKU-'.uniqid(),
            'category' => 'OTC',
            'unit' => 'pcs',
            'selling_price' => 12,
            'is_active' => true,
        ]);
        $stock = StockItem::firstOrFail();
        StockAdjustment::create([
            'stock_item_id' => $stock->id,
            'product_id' => $product->id,
            'location_id' => $location->id,
            'adjusted_by_id' => $user->id,
            'quantity_before' => 10,
            'quantity_after' => 9,
            'quantity_delta' => -1,
            'reason' => 'Cycle count',
        ]);
        Sanctum::actingAs($user);

        $this->getJson('/api/products?per_page=1&page=1')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 2);
        $this->getJson('/api/stock?per_page=1&page=1')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 1);
        $this->getJson('/api/stock-adjustments?per_page=1&page=1')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 1)
            ->assertJsonPath('meta.total', 1);
    }

    private function saleFixture(): array
    {
        $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $location = Location::create(['name' => 'Main Branch', 'type' => 'shop', 'is_active' => true]);
        $product = Product::create([
            'name' => 'Test Product',
            'sku' => 'SKU-'.uniqid(),
            'category' => 'OTC',
            'unit' => 'pcs',
            'selling_price' => 20,
            'is_active' => true,
        ]);
        $customer = Customer::create(['name' => 'Test Customer', 'phone' => '555-0101', 'is_active' => true]);
        $sale = Sale::create([
            'invoice_number' => 'INV-RETURN-'.uniqid(),
            'customer_id' => $customer->id,
            'location_id' => $location->id,
            'sold_by_id' => $user->id,
            'subtotal' => 100,
            'total' => 100,
            'amount_paid' => 100,
            'payment_method' => 'cash',
            'status' => 'completed',
        ]);
        $saleItem = SaleItem::create([
            'sale_id' => $sale->id,
            'product_id' => $product->id,
            'quantity' => 5,
            'unit_price' => 20,
            'discount' => 0,
            'total' => 100,
        ]);
        StockItem::create(['product_id' => $product->id, 'location_id' => $location->id, 'quantity' => 10]);

        return [$user, $location, $product, $customer, $sale, $saleItem];
    }
}
