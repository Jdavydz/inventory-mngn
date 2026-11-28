<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CashTransaction;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Sale;
use App\Models\StockItem;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function stats(Request $request): JsonResponse
    {
        $today = now()->toDateString();
        $thisMonth = now()->startOfMonth();
        $lastMonth = now()->subMonth()->startOfMonth();
        $lastMonthEnd = now()->subMonth()->endOfMonth();
        $isLocationScoped = ! $request->user()->hasFullAccess();
        $locationId = $isLocationScoped ? $request->user()->location_id : null;
        $salesQuery = Sale::query();
        $stockQuery = StockItem::query();
        $expenseQuery = Expense::query();
        $cashQuery = CashTransaction::query();
        $purchaseQuery = Purchase::query();
        if ($isLocationScoped && $locationId === null) {
            $salesQuery->whereRaw('1 = 0');
            $stockQuery->whereRaw('1 = 0');
            $expenseQuery->whereRaw('1 = 0');
            $cashQuery->whereRaw('1 = 0');
            $purchaseQuery->whereRaw('1 = 0');
        } elseif ($locationId !== null) {
            $salesQuery->where('location_id', $locationId);
            $stockQuery->where('location_id', $locationId);
            $expenseQuery->where('location_id', $locationId);
            $cashQuery->where('location_id', $locationId);
            $purchaseQuery->where('location_id', $locationId);
        }

        // Revenue
        $totalRevenue = (clone $salesQuery)->where('status', 'completed')->sum('total');
        $monthRevenue = (clone $salesQuery)->where('status', 'completed')
            ->whereBetween('created_at', [$thisMonth, now()])
            ->sum('total');
        $lastMonthRevenue = (clone $salesQuery)->where('status', 'completed')
            ->whereBetween('created_at', [$lastMonth, $lastMonthEnd])
            ->sum('total');

        // Orders / Sales
        $totalOrders = (clone $salesQuery)->where('status', 'completed')->count();
        $monthOrders = (clone $salesQuery)->where('status', 'completed')
            ->whereBetween('created_at', [$thisMonth, now()])
            ->count();

        // Products
        $totalProducts = Product::where('is_active', true)->count();
        $lowStock = (clone $stockQuery)->whereHas('product', function ($q) {
            $q->whereRaw('stock_items.quantity <= products.reorder_level');
        })->distinct('product_id')->count('product_id');

        // Expiring soon (within 30 days)
        $expiringSoon = (clone $stockQuery)->whereNotNull('expiry_date')
            ->where('expiry_date', '<=', now()->addDays(30))
            ->where('expiry_date', '>', now())
            ->where('quantity', '>', 0)
            ->count();

        // Customers
        $totalCustomers = Customer::where('is_active', true)->count();
        $newCustomersThisMonth = Customer::whereBetween('created_at', [$thisMonth, now()])->count();

        // Expenses
        $monthExpenses = (clone $expenseQuery)->whereBetween('date', [$thisMonth->toDateString(), $today])->sum('amount');

        // Cash balance
        $inflows = (clone $cashQuery)->whereIn('type', ['sale', 'deposit', 'customer_receipt'])->sum('amount');
        $outflows = (clone $cashQuery)->whereIn('type', ['purchase', 'expense', 'salary', 'logistics', 'withdrawal', 'miscellaneous', 'supplier_payment', 'customer_refund'])->sum('amount');
        $cashBalance = $inflows - $outflows;

        // Pending purchases
        $pendingPurchases = (clone $purchaseQuery)->where('status', 'pending')->count();

        $reorderNeeded = (clone $stockQuery)->leftJoin('products', 'products.id', '=', 'stock_items.product_id')
            ->leftJoin('product_variants', 'product_variants.id', '=', 'stock_items.product_variant_id')
            ->whereRaw('stock_items.quantity <= COALESCE(product_variants.reorder_level, products.reorder_level)')
            ->count('stock_items.id');
        $slowMovingStock = (clone $stockQuery)->where('quantity', '>', 0)->where('updated_at', '<=', now()->subDays(90))->count();
        $inventoryValuation = (float) (clone $stockQuery)->join('products', 'products.id', '=', 'stock_items.product_id')
            ->leftJoin('product_variants', 'product_variants.id', '=', 'stock_items.product_variant_id')
            ->selectRaw('SUM(stock_items.quantity * COALESCE(product_variants.cost_price, products.unit_cost, products.cost_price)) as valuation')
            ->value('valuation');
        $costOfGoodsSold = (float) DB::table('sale_items')->join('sales', 'sales.id', '=', 'sale_items.sale_id')
            ->join('products', 'products.id', '=', 'sale_items.product_id')
            ->leftJoin('product_variants', 'product_variants.id', '=', 'sale_items.product_variant_id')
            ->where('sales.status', 'completed')->whereBetween('sales.created_at', [$thisMonth, now()])
            ->when($isLocationScoped && $locationId === null, fn ($query) => $query->whereRaw('1 = 0'))
            ->when($locationId !== null, fn ($query) => $query->where('sales.location_id', $locationId))
            ->selectRaw('SUM(sale_items.quantity * COALESCE(product_variants.cost_price, products.unit_cost, products.cost_price)) as cost')
            ->value('cost');
        $openServiceOrders = DB::table('service_orders')->whereNotIn('status', ['completed', 'cancelled'])
            ->when($isLocationScoped && $locationId === null, fn ($query) => $query->whereRaw('1 = 0'))
            ->when($locationId !== null, fn ($query) => $query->where('location_id', $locationId))->count();

        // Top products by sales
        $topProducts = DB::table('sale_items')
            ->join('products', 'sale_items.product_id', '=', 'products.id')
            ->join('sales', 'sale_items.sale_id', '=', 'sales.id')
            ->where('sales.status', 'completed')
            ->when($isLocationScoped && $locationId === null, fn ($query) => $query->whereRaw('1 = 0'))
            ->when($locationId !== null, fn ($query) => $query->where('sales.location_id', $locationId))
            ->select('products.name', DB::raw('SUM(sale_items.quantity) as total_qty'), DB::raw('SUM(sale_items.total) as total_revenue'))
            ->groupBy('products.id', 'products.name')
            ->orderByDesc('total_revenue')
            ->limit(5)
            ->get();

        // Revenue trend (last 6 months)
        $revenueTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $month = now()->subMonths($i);
            $revenue = (clone $salesQuery)->where('status', 'completed')
                ->whereYear('created_at', $month->year)
                ->whereMonth('created_at', $month->month)
                ->sum('total');
            $revenueTrend[] = [
                'month' => $month->format('M'),
                'revenue' => round($revenue, 2),
            ];
        }

        return response()->json([
            'totalRevenue' => round($totalRevenue, 2),
            'monthRevenue' => round($monthRevenue, 2),
            'lastMonthRevenue' => round($lastMonthRevenue, 2),
            'revenueGrowth' => $lastMonthRevenue > 0
                ? round((($monthRevenue - $lastMonthRevenue) / $lastMonthRevenue) * 100, 1)
                : 0,
            'totalOrders' => $totalOrders,
            'monthOrders' => $monthOrders,
            'totalProducts' => $totalProducts,
            'lowStock' => $lowStock,
            'expiringSoon' => $expiringSoon,
            'totalCustomers' => $totalCustomers,
            'newCustomersThisMonth' => $newCustomersThisMonth,
            'monthExpenses' => round($monthExpenses, 2),
            'cashBalance' => round($cashBalance, 2),
            'pendingPurchases' => $pendingPurchases,
            'reorderNeeded' => $reorderNeeded,
            'slowMovingStock' => $slowMovingStock,
            'inventoryValuation' => round($inventoryValuation, 2),
            'costOfGoodsSold' => round($costOfGoodsSold, 2),
            'grossProfit' => round($monthRevenue - $costOfGoodsSold, 2),
            'grossMarginPercent' => $monthRevenue > 0 ? round((($monthRevenue - $costOfGoodsSold) / $monthRevenue) * 100, 1) : 0,
            'openServiceOrders' => $openServiceOrders,
            'topProducts' => $topProducts,
            'revenueTrend' => $revenueTrend,
            'totalSuppliers' => Supplier::where('is_active', true)->count(),
            'totalUsers' => User::where('is_active', true)->count(),
        ]);
    }
}
