<?php

namespace Database\Seeders;

use App\Models\CashTransaction;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Location;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\StockItem;
use App\Models\StockTransfer;
use App\Models\Supplier;
use App\Models\TransferItem;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::create(['name' => 'Dr. Emeka Okonkwo','email' => 'owner@pharmaplus.com','password' => Hash::make('password'),'role' => 'super_admin','phone' => '+234 802 345 6789','location' => 'Lagos HQ','is_active' => true]);
        $manager = User::create(['name' => 'Ngozi Adeyemi','email' => 'manager@pharmaplus.com','password' => Hash::make('password'),'role' => 'admin','phone' => '+234 803 456 7890','location' => 'Lekki Branch','is_active' => true]);
        $cashier = User::create(['name' => 'Chidi Obi','email' => 'cashier@pharmaplus.com','password' => Hash::make('password'),'role' => 'cashier','phone' => '+234 808 567 8901','location' => 'Lekki Branch','is_active' => true]);
        $storeKeeper = User::create(['name' => 'Amaka Eze','email' => 'store@pharmaplus.com','password' => Hash::make('password'),'role' => 'store_keeper','phone' => '+234 805 678 9012','location' => 'Central Warehouse','is_active' => true]);

        $warehouse1 = Location::create(['name' => 'Central Warehouse','type' => 'warehouse','address' => '15 Industrial Road, Apapa, Lagos','manager' => 'Amaka Eze','is_active' => true]);
        $warehouse2 = Location::create(['name' => 'North Warehouse','type' => 'warehouse','address' => '8 Zaria Road, Kano','manager' => 'Hassan Musa','is_active' => true]);
        $shop1 = Location::create(['name' => 'Lekki Branch','type' => 'shop','address' => '23 Admiralty Way, Lekki Phase 1, Lagos','manager' => 'Ngozi Adeyemi','is_active' => true]);
        $shop2 = Location::create(['name' => 'Victoria Island Branch','type' => 'shop','address' => '7 Adeola Odeku Street, Victoria Island, Lagos','manager' => 'Tunde Bello','is_active' => true]);
        $shop3 = Location::create(['name' => 'Ikeja Branch','type' => 'shop','address' => '12 Allen Avenue, Ikeja, Lagos','manager' => 'Funke Lawson','is_active' => true]);

        $suppliers = [];
        $suppliersData = [
            ['Emzor Pharmaceutical Industries','Mr. Chukwuemeka Obi','supply@emzor.com','+234 1 770 5555','3 Sapara Williams St, Ikeja, Lagos',30,4.8,250000],
            ['Fidson Healthcare PLC','Mrs. Funmi Adedayo','procurement@fidson.com','+234 1 270 5000','28 Oregun Road, Ikeja, Lagos',45,4.5,180000],
            ['Neimeth International','Dr. Babatunde Akinyemi','orders@neimeth.com','+234 1 496 2020','1 Obagun Ave, Matori, Lagos',30,4.2,95000],
            ['May & Baker Nigeria PLC','Alhaji Usman Kano','sales@mayandbaker.com','+234 1 642 4090','Plot 3&4 Mobolaji Bank-Anthony Way, Ikeja',60,4.6,320000],
            ['Swiss Pharma Nigeria','Ms. Ifeoma Nwosu','info@swisspharma.ng','+234 1 740 6060','20 Kudirat Abiola Way, Oregun, Lagos',30,4.0,60000],
        ];
        foreach ($suppliersData as [$n,$cp,$e,$ph,$ad,$pt,$r,$b]) {
            $suppliers[] = Supplier::create(['name'=>$n,'contact_person'=>$cp,'email'=>$e,'phone'=>$ph,'address'=>$ad,'payment_terms'=>$pt,'rating'=>$r,'balance'=>$b,'is_active'=>true]);
        }

        Customer::create(['type'=>'wholesale','name'=>'HealthPlus Pharmacy Chain','contact_person'=>'Dr. Adesola Williams','email'=>'purchase@healthplus.com','phone'=>'+234 809 000 1234','address'=>'10 Ozumba Mbadiwe, VI, Lagos','credit_limit'=>2000000,'payment_terms'=>30,'balance'=>450000,'total_purchases'=>8500000,'is_active'=>true]);
        Customer::create(['type'=>'wholesale','name'=>'Medicare Distributors','contact_person'=>'Mallam Ibrahim Yakubu','email'=>'orders@medicare.ng','phone'=>'+234 803 111 2233','address'=>'Shop 5, Oyingbo Market, Lagos','credit_limit'=>1500000,'payment_terms'=>45,'balance'=>200000,'total_purchases'=>5200000,'is_active'=>true]);
        $retailCust = Customer::create(['type'=>'retail','name'=>'Mrs. Adaeze Okonkwo','contact_person'=>'Adaeze Okonkwo','email'=>'adaeze@gmail.com','phone'=>'+234 808 444 5566','address'=>'12 Bode Thomas Street, Surulere','credit_limit'=>50000,'payment_terms'=>0,'balance'=>0,'total_purchases'=>125000,'is_active'=>true]);

        $productsData = [
            ['Amoxicillin 500mg','Amoxil','Antibiotics','GlaxoSmithKline','AMX500-001','6850112345001',450,850,750,100,500,true,18],
            ['Paracetamol 500mg','Panadol','Analgesics','GlaxoSmithKline','PCM500-002','6850112345002',120,300,250,200,1000,false,24],
            ['Metformin 500mg','Glucophage','Antidiabetics','Sanofi','MET500-003','6850112345003',380,720,620,50,300,true,18],
            ['Amlodipine 5mg','Norvasc','Antihypertensives','Pfizer','AML005-004','6850112345004',520,980,850,30,200,true,12],
            ['Artemether/Lumefantrine','Coartem','Antimalarials','Novartis','ALU006-005','6850112345005',1200,2200,1900,80,400,false,12],
            ['Ibuprofen 400mg','Brufen','Analgesics','Abbott','IBU400-006','6850112345006',150,350,300,150,800,false,24],
            ['Omeprazole 20mg','Losec','Gastrointestinals','AstraZeneca','OMP020-007','6850112345007',380,750,650,60,300,false,12],
            ['Atorvastatin 20mg','Lipitor','Cardiovascular','Pfizer','ATO020-008','6850112345008',680,1350,1150,40,200,true,15],
            ['Azithromycin 500mg','Zithromax','Antibiotics','Pfizer','AZI500-009','6850112345009',820,1600,1400,50,250,false,12],
            ['Vitamin C 1000mg','Redoxon','Vitamins','Bayer','VTC100-010','6850112345010',200,450,400,100,500,false,24],
            ['Doxycycline 100mg','Vibramycin','Antibiotics','Pfizer','DOX100-011','6850112345011',350,700,600,60,300,false,12],
            ['Metronidazole 400mg','Flagyl','Antibiotics','Sanofi','MET400-012','6850112345012',180,380,320,120,600,false,24],
            ['Cetirizine 10mg','Zyrtec','Antihistamines','UCB Pharma','CET010-013','6850112345013',280,580,500,80,400,false,12],
            ['Lisinopril 10mg','Zestril','Antihypertensives','AstraZeneca','LIS010-014','6850112345014',450,900,780,50,250,true,18],
            ['Prednisolone 5mg','Deltacortril','Corticosteroids','Pfizer','PRD005-015','6850112345015',320,650,560,40,200,true,12],
            ['Cough Syrup 200ml','Benylin','Cough & Cold','Johnson & Johnson','COS200-016','6850112345016',580,1100,950,60,300,false,12],
            ['Oral Rehydration Salt','ORS Sachet','Gastrointestinals','Emzor','ORS001-017','6850112345017',80,180,150,200,1000,false,24],
            ['Folic Acid 5mg','Folicare','Vitamins','May & Baker','FOL005-018','6850112345018',120,280,240,100,500,false,24],
            ['Ciprofloxacin 500mg','Ciprobay','Antibiotics','Bayer','CIP500-019','6850112345019',550,1100,950,70,350,false,12],
            ['Insulin Glargine','Lantus','Antidiabetics','Sanofi','INS001-020','6850112345020',3500,6500,5800,20,100,true,6],
        ];

        $products = [];
        foreach ($productsData as [$generic,$brand,$cat,$mfr,$sku,$barcode,$cost,$price,$wholesale,$reorder,$max,$rx,$months]) {
            $products[] = Product::create(['name'=>$brand,'generic_name'=>$generic,'brand_name'=>$brand,'category'=>$cat,'manufacturer'=>$mfr,'sku'=>$sku,'barcode'=>$barcode,'cost_price'=>$cost,'selling_price'=>$price,'wholesale_price'=>$wholesale,'reorder_level'=>$reorder,'max_stock_level'=>$max,'requires_prescription'=>$rx,'expiry_date'=>now()->addMonths($months),'description'=>"Quality {$generic}",'unit'=>'tablets','is_active'=>true]);
        }

        foreach ($products as $i => $product) {
            StockItem::create(['product_id'=>$product->id,'location_id'=>$warehouse1->id,'quantity'=>rand(200,500),'batch_number'=>'BATCH-'.strtoupper(substr(md5($product->sku),0,6)),'expiry_date'=>$product->expiry_date]);
            StockItem::create(['product_id'=>$product->id,'location_id'=>$shop1->id,'quantity'=>rand(50,150),'batch_number'=>'BATCH-'.strtoupper(substr(md5($product->sku.'1'),0,6)),'expiry_date'=>$product->expiry_date]);
            if ($i % 2 === 0) {
                StockItem::create(['product_id'=>$product->id,'location_id'=>$shop2->id,'quantity'=>rand(30,100),'batch_number'=>'BATCH-'.strtoupper(substr(md5($product->sku.'2'),0,6)),'expiry_date'=>$product->expiry_date]);
            }
        }

        for ($s = 1; $s <= 15; $s++) {
            $randProds = collect($products)->random(rand(2,4));
            $subtotal = 0;
            $items = [];
            foreach ($randProds as $p) {
                $qty = rand(1,5); $total = $p->selling_price * $qty; $subtotal += $total;
                $items[] = ['product'=>$p,'qty'=>$qty,'price'=>$p->selling_price,'total'=>$total];
            }
            $sale = Sale::create(['invoice_number'=>'INV-'.str_pad($s,6,'0',STR_PAD_LEFT),'customer_id'=>$s%3===0?$retailCust->id:null,'location_id'=>$shop1->id,'sold_by_id'=>$cashier->id,'subtotal'=>$subtotal,'discount'=>0,'tax'=>0,'total'=>$subtotal,'amount_paid'=>$subtotal,'change'=>0,'payment_method'=>collect(['cash','card','transfer'])->random(),'status'=>'completed','created_at'=>now()->subDays(rand(0,30)),'updated_at'=>now()->subDays(rand(0,30))]);
            foreach ($items as $item) {
                SaleItem::create(['sale_id'=>$sale->id,'product_id'=>$item['product']->id,'quantity'=>$item['qty'],'unit_price'=>$item['price'],'discount'=>0,'total'=>$item['total']]);
            }
            CashTransaction::create(['type'=>'sale','amount'=>$subtotal,'description'=>"Sale #{$sale->invoice_number}",'location_id'=>$shop1->id,'processed_by_id'=>$cashier->id,'reference'=>$sale->invoice_number,'created_at'=>$sale->created_at]);
        }

        for ($p = 1; $p <= 8; $p++) {
            $supplier = $suppliers[array_rand($suppliers)];
            $randProds = collect($products)->random(rand(3,5));
            $subtotal = 0;
            $purchase = Purchase::create(['po_number'=>'PO-'.str_pad($p,6,'0',STR_PAD_LEFT),'supplier_id'=>$supplier->id,'location_id'=>$warehouse1->id,'subtotal'=>0,'tax'=>0,'total'=>0,'amount_paid'=>0,'status'=>$p<=5?'received':'pending','expected_date'=>now()->addDays(rand(3,14)),'received_date'=>$p<=5?now()->subDays(rand(1,10)):null,'created_at'=>now()->subDays(rand(5,60)),'updated_at'=>now()->subDays(rand(0,5))]);
            foreach ($randProds as $prod) {
                $qty = rand(50,200); $total = $prod->cost_price * $qty; $subtotal += $total;
                PurchaseItem::create(['purchase_id'=>$purchase->id,'product_id'=>$prod->id,'quantity'=>$qty,'received_quantity'=>$p<=5?$qty:0,'unit_cost'=>$prod->cost_price,'total'=>$total,'expiry_date'=>$prod->expiry_date,'batch_number'=>'PBT-'.strtoupper(substr(md5($prod->sku.$p),0,8))]);
            }
            $purchase->update(['subtotal'=>$subtotal,'total'=>$subtotal]);
        }

        $transfer = StockTransfer::create(['transfer_number'=>'TRF-000001','from_location_id'=>$warehouse1->id,'to_location_id'=>$shop1->id,'requested_by_id'=>$storeKeeper->id,'approved_by_id'=>$admin->id,'status'=>'received','notes'=>'Monthly replenishment for Lekki Branch','requested_at'=>now()->subDays(7)]);
        foreach (collect($products)->random(3) as $prod) {
            $qty = rand(30,80);
            TransferItem::create(['stock_transfer_id'=>$transfer->id,'product_id'=>$prod->id,'requested_quantity'=>$qty,'approved_quantity'=>$qty,'dispatched_quantity'=>$qty,'received_quantity'=>$qty]);
        }

        $transfer2 = StockTransfer::create(['transfer_number'=>'TRF-000002','from_location_id'=>$warehouse1->id,'to_location_id'=>$shop2->id,'requested_by_id'=>$storeKeeper->id,'status'=>'pending','notes'=>'Restock VI Branch','requested_at'=>now()->subDay()]);
        foreach (collect($products)->random(3) as $prod) {
            TransferItem::create(['stock_transfer_id'=>$transfer2->id,'product_id'=>$prod->id,'requested_quantity'=>rand(20,60)]);
        }

        $expensesData = [
            ['salaries',1500000,'Staff salaries for November 2024',$shop1->id],
            ['utilities',45000,'PHCN electricity bill - Lekki Branch',$shop1->id],
            ['rent',750000,'Quarterly rent - Lekki Branch',$shop1->id],
            ['logistics',85000,'Delivery costs - Lagos routes',$warehouse1->id],
            ['maintenance',35000,'Generator service and repairs',$warehouse1->id],
            ['marketing',120000,'Social media and flyer printing',$shop1->id],
            ['utilities',30000,'Water and internet bills - VI Branch',$shop2->id],
            ['salaries',800000,'Staff salaries - VI Branch',$shop2->id],
            ['miscellaneous',25000,'Office supplies and stationery',$shop1->id],
            ['logistics',55000,'Cross-state delivery charges',$warehouse1->id],
        ];
        foreach ($expensesData as [$cat,$amount,$desc,$locId]) {
            Expense::create(['category'=>$cat,'amount'=>$amount,'description'=>$desc,'location_id'=>$locId,'date'=>now()->subDays(rand(1,30))->toDateString(),'approved_by_id'=>$admin->id]);
            CashTransaction::create(['type'=>'expense','amount'=>$amount,'description'=>$desc,'location_id'=>$locId,'processed_by_id'=>$admin->id]);
        }
    }
}
