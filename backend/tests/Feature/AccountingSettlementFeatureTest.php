<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Location;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\Supplier;
use App\Models\User;
use App\Services\AccountingService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AccountingSettlementFeatureTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_receipt_reduces_debtor_balance(): void
    {
        $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $location = Location::query()->create([
            'name' => 'Main Branch',
            'type' => 'shop',
            'address' => 'Central',
            'manager' => 'Manager',
            'is_active' => true,
        ]);
        $customer = Customer::query()->create([
            'type' => 'wholesale',
            'name' => 'Acme Pharmacy',
            'phone' => '12345',
            'balance' => 0,
            'total_purchases' => 0,
            'is_active' => true,
        ]);
        $product = Product::query()->create([
            'name' => 'Paracetamol',
            'sku' => 'PARA-001',
            'category' => 'Drugs',
            'unit' => 'pack',
            'cost_price' => 50,
            'selling_price' => 100,
            'reorder_level' => 5,
            'is_active' => true,
        ]);

        Sanctum::actingAs($user);

        app(AccountingService::class)->ensureDefaultAccounts();

        $sale = Sale::query()->create([
            'invoice_number' => 'INV-TEST',
            'customer_id' => $customer->id,
            'location_id' => $location->id,
            'sold_by_id' => $user->id,
            'subtotal' => 100,
            'discount' => 0,
            'tax' => 0,
            'total' => 100,
            'amount_paid' => 0,
            'change' => 0,
            'payment_method' => 'credit',
            'status' => 'completed',
        ]);
        SaleItem::query()->create([
            'sale_id' => $sale->id,
            'product_id' => $product->id,
            'quantity' => 1,
            'unit_price' => 100,
            'discount' => 0,
            'total' => 100,
        ]);

        app(AccountingService::class)->syncSale($sale->fresh()->load(['items.product']), $user);

        $this->postJson('/api/accounting/customer-receipts', [
            'customerId' => $customer->id,
            'locationId' => $location->id,
            'receiptDate' => now()->toDateString(),
            'paymentMethod' => 'cash',
            'amount' => 40,
            'reference' => 'RCPT-001',
        ])->assertCreated();

        $customer->refresh();
        $this->assertSame(60.0, (float) $customer->balance);
    }

    public function test_supplier_payment_reduces_creditor_balance(): void
    {
        $user = User::factory()->create(['role' => 'super_admin', 'is_active' => true]);
        $location = Location::query()->create([
            'name' => 'Main Branch',
            'type' => 'shop',
            'address' => 'Central',
            'manager' => 'Manager',
            'is_active' => true,
        ]);
        $supplier = Supplier::query()->create([
            'name' => 'Health Supplier',
            'phone' => '12345',
            'balance' => 0,
            'is_active' => true,
        ]);
        $purchase = Purchase::query()->create([
            'po_number' => 'PO-TEST',
            'supplier_id' => $supplier->id,
            'location_id' => $location->id,
            'subtotal' => 100,
            'tax' => 0,
            'total' => 100,
            'amount_paid' => 0,
            'status' => 'received',
            'received_date' => now()->toDateString(),
        ]);
        $product = Product::query()->create([
            'name' => 'Vitamin C',
            'sku' => 'VITC-001',
            'category' => 'Supplements',
            'unit' => 'pack',
            'cost_price' => 40,
            'selling_price' => 70,
            'reorder_level' => 5,
            'is_active' => true,
        ]);
        PurchaseItem::query()->create([
            'purchase_id' => $purchase->id,
            'product_id' => $product->id,
            'quantity' => 2,
            'received_quantity' => 2,
            'unit_cost' => 50,
            'total' => 100,
        ]);

        Sanctum::actingAs($user);

        app(AccountingService::class)->syncPurchase($purchase->fresh(), $user);

        $this->postJson('/api/accounting/supplier-payments', [
            'supplierId' => $supplier->id,
            'locationId' => $location->id,
            'paymentDate' => now()->toDateString(),
            'paymentMethod' => 'cash',
            'amount' => 25,
            'reference' => 'PAY-001',
        ])->assertCreated();

        $supplier->refresh();
        $this->assertSame(75.0, (float) $supplier->balance);
    }
}
