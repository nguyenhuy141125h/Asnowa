<?php
/** Read-only export of the existing local Laravel interface. */
declare(strict_types=1);
$source = $argv[1] ?? 'C:/xampp/htdocs/laravelpro/snowa';
$target = dirname(__DIR__);
require $source.'/vendor/autoload.php';
$app = require $source.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
foreach (['.export-cache/views', '.export-cache/logs', '.export-cache/html', '.export-cache/migrations'] as $directory) {
    if (!is_dir($target.'/'.$directory)) mkdir($target.'/'.$directory, 0777, true);
}
config([
    'session.driver' => 'array', 'cache.default' => 'array',
    'view.compiled' => $target.'/.export-cache/views',
    'logging.default' => 'single', 'logging.channels.single.path' => $target.'/.export-cache/logs/export.log',
    'app.debug' => false, 'app.url' => 'http://snowa.demo',
]);
Illuminate\Support\Facades\URL::forceRootUrl('http://snowa.demo');
$sample = in_array('--sample', $argv, true);
if ($sample) {
    $database = $target.'/.export-cache/sample.sqlite';
    if (file_exists($database) && !file_exists($target.'/.export-cache/sample-ready')) unlink($database);
    if (!file_exists($database)) touch($database);
    config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => $database]);
    Illuminate\Support\Facades\DB::purge();
    foreach (glob($source.'/database/migrations/*.php') as $migration) {
        $content = file_get_contents($migration);
        if (str_contains(basename($migration), 'require_one_recipe_owner')) {
            // SQLite cannot add this MySQL CHECK constraint; render-only fixture database.
            $content = preg_replace('/DB::statement\([^;]+;/', '/* MySQL-only constraint omitted in the SQLite demo fixture. */', $content);
        }
        file_put_contents($target.'/.export-cache/migrations/'.basename($migration), $content);
    }
    Illuminate\Support\Facades\Artisan::call('migrate', ['--path' => $target.'/.export-cache/migrations', '--realpath' => true, '--force' => true]);
    if (App\Models\User::count() === 0) {
        Illuminate\Database\Eloquent\Model::withoutEvents(function () {
            App\Models\User::create(['name' => 'Quản trị viên', 'email' => 'demo@example.com', 'password' => Illuminate\Support\Str::random(40), 'status' => 'active']);
            foreach ([['sửa tươi', 'ml', 10000, 3000], ['Bột matcha', 'g', 2000, 500], ['Cà phê rang xay', 'g', 2500, 500], ['Đào ngâm', 'g', 1200, 500], ['Xoài tươi', 'g', 3000, 1000]] as [$name, $unit, $stock, $min]) {
                App\Models\InventoryItem::create(['name' => $name, 'type' => 'ingredient', 'unit' => $unit, 'current_stock' => $stock, 'min_stock' => $min, 'status' => true]);
            }
            foreach (['AboutAndSiteSettingsSeeder', 'VisibleProductsSeeder', 'VisibleToppingsSeeder', 'ProductToppingExamplesSeeder', 'CustomerExamplesSeeder', 'OrderExamplesSeeder', 'AnalyticsDemoSeeder', 'AccessControlSeeder', 'StaffExamplesSeeder', 'PromotionExamplesSeeder', 'PageExamplesSeeder', 'InventorySlipExamplesSeeder', 'InventoryAlertExamplesSeeder'] as $seeder) {
                $class = 'Database\\Seeders\\'.$seeder;
                app($class)->run();
                echo 'Sample: '.$seeder.PHP_EOL;
            }
        });
        touch($target.'/.export-cache/sample-ready');
    }
    Illuminate\Database\Eloquent\Model::withoutEvents(function () {
        foreach ([['Khách hàng mẫu', 'guest@example.com', 'Tư vấn đặt tiệc nhóm', 'Mình muốn tìm hiểu không gian cho nhóm 10 người vào cuối tuần. Snowa có thể tư vấn giúp mình không?'], ['Đối tác mẫu', 'partner@example.com', 'Đề xuất hợp tác', 'Xin chào Snowa, chúng tôi muốn trao đổi về một chương trình hợp tác.']] as [$name, $email, $subject, $message]) {
            App\Models\ContactMessage::firstOrCreate(['email' => $email], ['name' => $name, 'phone' => '0888000200', 'topic' => $subject, 'message' => $message]);
        }
    });
}
$db = Illuminate\Support\Facades\DB::connection();
if ($db->getDriverName() === 'mysql') $db->statement('SET TRANSACTION READ ONLY');
$db->beginTransaction();
try {
    $user = App\Models\User::where('status', 'active')->whereDoesntHave('staffProfile')->first()
        ?? App\Models\User::where('status', 'active')->firstOrFail();
    $order = App\Models\Order::latest('id')->first();
    $product = App\Models\Product::first();
    $category = App\Models\Category::where('slug', '!=', 'khac')->first();
    $topping = App\Models\Topping::first();
    $staff = App\Models\User::whereHas('staffProfile')->first();
    $role = App\Models\Role::first();
    $contact = App\Models\ContactMessage::first();
    $page = App\Models\Page::first();
    $ingredient = App\Models\InventoryItem::first();
    $promotion = App\Models\Promotion::first();
    $pages = [
        'index' => '/admin/dashboard', 'sales' => '/admin/sales',
        'orders' => '/admin/orders', 'order-detail' => '/admin/orders/detail/'.($order?->id ?? ''),
        'reports' => '/admin/reports', 'products' => '/admin/products',
        'create-product' => '/admin/products/create', 'product-categories' => '/admin/categories',
        'create-category' => '/admin/categories/category', 'toppings' => '/admin/toppings',
        'create-topping' => '/admin/toppings/create', 'inventory' => '/admin/inventory', 'create-inventory' => '/admin/inventory/create',
        'inventory-alerts' => '/admin/inventory/alerts', 'inventory-receipt' => '/admin/inventory/receipt',
        'inventory-receipts' => '/admin/inventory/receipts', 'inventory-issue' => '/admin/inventory/issue',
        'inventory-transactions' => '/admin/inventory/transactions', 'customers' => '/admin/customers',
        'promotions-admin' => '/admin/promotions', 'create-promotion' => '/admin/promotions/create',
        'staff' => '/admin/staff', 'create-staff' => '/admin/staff/create',
        'managers' => '/admin/staff?team=managers', 'team' => '/admin/staff?team=all', 'roles' => '/admin/access-control/roles',
        'create-role' => '/admin/access-control/roles/create', 'pages' => '/admin/pages',
        'create-page' => '/admin/pages/create', 'contacts' => '/admin/contact-messages',
        'activity-logs' => '/admin/activity-logs', 'settings' => '/admin/settings',
        'profile' => '/admin/profile', 'login' => '/admin/login',
    ];
    if ($product) $pages['edit-product'] = '/admin/products/'.$product->id.'/edit';
    if ($category) $pages['edit-category'] = '/admin/categories/category/'.$category->id.'/edit';
    if ($staff) $pages['edit-staff'] = '/admin/staff/'.$staff->id.'/edit';
    if ($topping) $pages['edit-topping'] = '/admin/toppings/'.$topping->id.'/edit';
    if ($role) $pages['edit-role'] = '/admin/access-control/roles/'.$role->id.'/edit';
    if ($page) $pages['edit-page'] = '/admin/pages/'.$page->id.'/edit';
    if ($ingredient) $pages['inventory-detail'] = '/admin/inventory/'.$ingredient->id;
    if ($promotion) $pages['promotion-detail'] = '/admin/promotions/'.$promotion->id;
    foreach (['today', '7d', '30d', 'month'] as $period) {
        $pages['demo-snapshots/dashboard-'.$period] = '/admin/dashboard?period='.$period;
        $pages['demo-snapshots/reports-'.$period] = '/admin/reports?period='.$period;
    }
    $pages['demo-snapshots/reports-year'] = '/admin/reports?period=year';
    foreach (App\Models\Order::orderByDesc('id')->get(['id']) as $record) $pages['demo-snapshots/order-'.$record->id] = '/admin/orders/detail/'.$record->id;
    foreach (App\Models\Product::all(['id']) as $record) $pages['demo-snapshots/product-'.$record->id] = '/admin/products/'.$record->id.'/edit';
    foreach (App\Models\Topping::all(['id']) as $record) $pages['demo-snapshots/topping-'.$record->id] = '/admin/toppings/'.$record->id.'/edit';
    foreach (App\Models\Category::where('slug', '!=', 'khac')->get(['id']) as $record) $pages['demo-snapshots/category-'.$record->id] = '/admin/categories/category/'.$record->id.'/edit';
    foreach (App\Models\Promotion::all(['id']) as $record) {
        $pages['demo-snapshots/promotion-'.$record->id] = '/admin/promotions/'.$record->id;
        $pages['demo-snapshots/promotion-edit-'.$record->id] = '/admin/promotions/'.$record->id.'/edit';
    }
    foreach (App\Models\InventoryItem::all(['id']) as $record) $pages['demo-snapshots/inventory-'.$record->id] = '/admin/inventory/'.$record->id;
    foreach (App\Models\StockDocument::all(['id', 'type', 'document_code']) as $record) $pages['demo-snapshots/stock-'.$record->id] = '/admin/inventory/'.($record->type === 'import' ? 'receipts' : 'issues').'/detail?code='.$record->document_code;
    foreach (App\Models\User::whereHas('staffProfile')->get(['id']) as $record) $pages['demo-snapshots/staff-'.$record->id] = '/admin/staff/'.$record->id.'/edit';
    foreach (App\Models\Role::all(['id']) as $record) $pages['demo-snapshots/role-'.$record->id] = '/admin/access-control/roles/'.$record->id.'/edit';
    foreach (App\Models\Page::all(['id']) as $record) $pages['demo-snapshots/page-'.$record->id] = '/admin/pages/'.$record->id.'/edit';
    foreach (App\Models\ContactMessage::all(['id']) as $record) $pages['demo-snapshots/contact-'.$record->id] = '/admin/contact-messages/'.$record->id;
    foreach (['orders' => App\Models\Order::count(), 'customers' => App\Models\Customer::count(), 'inventory' => App\Models\InventoryItem::count(), 'pages' => App\Models\Page::count(), 'staff' => App\Models\StaffProfile::count()] as $list => $count) {
        for ($p = 2; $p <= (int) ceil($count / 10); $p++) $pages['demo-snapshots/'.$list.'-page-'.$p] = '/admin/'.$list.'?page='.$p;
    }
    foreach (App\Models\Category::all(['id']) as $record) {
        $pages['demo-snapshots/sales-category-'.$record->id] = '/admin/sales?category_id='.$record->id.'&type=all';
        $pages['demo-snapshots/products-category-'.$record->id] = '/admin/products?category_id='.$record->id;
    }
    foreach (['drink', 'food'] as $type) $pages['demo-snapshots/sales-type-'.$type] = '/admin/sales?category_id=all&type='.$type;
    $manifest = ['source' => 'Laravel Snowa local interface', 'exported_at' => date(DATE_ATOM), 'pages' => [], 'routes' => []];
    $kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
    foreach ($pages as $filename => $uri) {
        Illuminate\Support\Facades\Auth::forgetGuards();
        if ($filename !== 'login') Illuminate\Support\Facades\Auth::guard('web')->setUser($user);
        $request = Illuminate\Http\Request::create('http://snowa.demo'.$uri, 'GET');
        $app->instance('request', $request);
        $app['url']->setRequest($request);
        $response = $kernel->handle($request);
        $status = $response->getStatusCode();
        if ($status === 200) {
            $output = $target.'/.export-cache/html/'.$filename.'.html';
            if (!is_dir(dirname($output))) mkdir(dirname($output), 0777, true);
            file_put_contents($output, $response->getContent());
            $manifest['pages'][$filename] = $uri;
        }
        echo $filename.' '.$status.PHP_EOL;
    }
    foreach (Illuminate\Support\Facades\Route::getRoutes() as $route) {
        if (in_array('GET', $route->methods(), true) && $route->getName()) {
            $manifest['routes'][$route->getName()] = '/'.$route->uri();
        }
    }
    file_put_contents($target.'/.export-cache/manifest.json', json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $snapshot = [
        'customers' => App\Models\Customer::get(['id', 'name', 'phone', 'email', 'points_balance', 'status']),
        'products' => App\Models\Product::with(['variants', 'toppings', 'category'])->get(),
        'categories' => App\Models\Category::all(),
        'toppings' => App\Models\Topping::all(),
        'orders' => App\Models\Order::with(['items.toppings', 'payment', 'customer'])->get(),
        'inventory' => App\Models\InventoryItem::all(),
        'settings' => Illuminate\Support\Facades\DB::table('site_settings')->first(),
    ];
    file_put_contents($target.'/.export-cache/data.json', json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
} finally {
    $db->rollBack();
}
