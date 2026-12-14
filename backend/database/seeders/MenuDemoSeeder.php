<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Card;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\User;
use App\Services\Menu;
use Illuminate\Database\Seeder;

// Solo local: negocio de ejemplo con menú digital para probar el panel y la mini web.
// php artisan db:seed --class=MenuDemoSeeder  → entra con demo-menu@clipcard.test / MenuDemo2026
class MenuDemoSeeder extends Seeder
{
    public function run(): void
    {
        abort_if(app()->environment('production'), 403);
        $u = User::updateOrCreate(['email' => 'demo-menu@clipcard.test'], ['name' => 'Demo Menú', 'password' => 'MenuDemo2026', 'role' => 'client', 'status' => 'Activo']);
        $u->forceFill(['must_change_password' => false])->save();
        $a = Account::firstOrCreate(['user_id' => $u->id], ['name' => 'Café Prueba']);
        $card = Card::where('public_id', 'DEMO01')->firstOrFail();
        $p = Page::findOrFail($card->page_id);
        $card->update(['account_id' => $a->id]);
        $p->update(['account_id' => $a->id, 'category' => 'Cafetería', 'theme' => 'sunset', 'sections' => [...($p->sections ?? []), 'menu' => true, 'promos' => true]]);
        if (! MenuItem::where('page_id', $p->id)->exists()) Menu::import($p, ['categories' => [
            ['name' => 'Café', 'emoji' => 'local_cafe', 'items' => [['name' => 'Capuchino', 'price' => 55, 'description' => 'Espresso con leche cremosa y espuma.', 'tags' => ['recomendado'], 'featured' => true], ['name' => 'Americano', 'price' => 40], ['name' => 'Latte', 'price' => 55, 'featured' => true, 'tags' => ['nuevo']]]],
            ['name' => 'Postres', 'emoji' => 'cake', 'items' => [['name' => 'Pay de queso', 'price' => 60, 'description' => 'Receta de la casa con base de galleta.'], ['name' => 'Brownie', 'price' => 45, 'available' => false]]],
            ['name' => 'Bebidas frías', 'emoji' => 'local_drink', 'items' => [['name' => 'Frappé de caramelo', 'price' => 70, 'priceNote' => '16 oz']]],
        ]]);
        $this->sanMiguelito($a);
        $pay = MenuItem::where('page_id', $p->id)->where('name', 'Pay de queso')->value('id');
        $p->update(['promos' => [['title' => '2x1 en pay de queso', 'text' => 'De lunes a jueves.', 'until' => null, 'image' => null, 'itemId' => $pay]]]);
    }

    /** Restaurante real de Querétaro (datos de Google) con menú SIMULADO para demostraciones. */
    private function sanMiguelito(Account $a): void
    {
        $placeId = 'ChIJE6Bjxp5a04URLzXL5WHipiY';
        $p = Page::firstOrCreate(['place_id' => $placeId], ['account_id' => $a->id, 'name' => 'San Miguelito - Querétaro']);
        $p->update(['account_id' => $a->id, 'name' => 'San Miguelito', 'category' => 'Restaurante mexicano', 'theme' => 'c:#121212',
            'google_review_url' => \App\Services\GooglePlaces::reviewUrl($placeId),
            'sections' => ['reviews' => true, 'links' => false, 'wifi' => false, 'menu' => true, 'promos' => true, 'loyalty' => false, 'roulette' => false]]);
        $c = Card::firstOrNew(['public_id' => 'QRO001']);
        $base = Card::where('public_id', 'DEMO01')->first()->only(['product', 'chip', 'lot_id', 'plan']);
        $c->fill([...$base, 'id' => $c->id ?? 'TC-QRO1', 'activation_code' => $c->activation_code ?? 'QRO1-DEMO-01', 'status' => 'Activa', 'destination' => 'Mini página',
            'page_id' => $p->id, 'account_id' => $a->id, 'activated_at' => $c->activated_at ?? now()])->save();
        try { $p->syncGoogleIdentity(); \App\Services\BusinessImages::refresh($p, true); } catch (\Throwable $e) { report($e); }
        if (MenuItem::where('page_id', $p->id)->exists()) return;
        Menu::import($p, ['categories' => [
            ['name' => 'Desayunos', 'emoji' => 'egg_alt', 'items' => [
                ['name' => 'Chilaquiles San Miguelito', 'price' => 145, 'description' => 'Rojos o verdes, con pollo deshebrado, crema, queso fresco y huevo estrellado.', 'tags' => ['recomendado'], 'featured' => true],
                ['name' => 'Enfrijoladas', 'price' => 125, 'description' => 'Rellenas de pollo, bañadas en frijol de la olla con chorizo.'],
                ['name' => 'Huevos rancheros', 'price' => 115, 'description' => 'Sobre tortilla dorada con salsa de molcajete.', 'tags' => ['picante']]]],
            ['name' => 'Antojitos', 'emoji' => 'lunch_dining', 'items' => [
                ['name' => 'Gorditas de migajas', 'price' => 95, 'priceNote' => 'Orden de 3', 'description' => 'Tradición queretana, con salsa verde y queso.', 'tags' => ['recomendado'], 'featured' => true],
                ['name' => 'Enchiladas queretanas', 'price' => 155, 'description' => 'Con papa, zanahoria, lechuga y queso añejo.', 'featured' => true],
                ['name' => 'Tlacoyos de haba', 'price' => 85, 'priceNote' => 'Orden de 2', 'tags' => ['vegetariano']]]],
            ['name' => 'Platos fuertes', 'emoji' => 'dinner_dining', 'items' => [
                ['name' => 'Mole poblano', 'price' => 195, 'description' => 'Pierna de pollo en mole de la casa, arroz rojo y ajonjolí.'],
                ['name' => 'Arrachera al carbón', 'price' => 265, 'description' => '300 g con guacamole, nopal asado y cebollitas.', 'tags' => ['recomendado']],
                ['name' => 'Chile en nogada', 'price' => 235, 'description' => 'De temporada: relleno de picadillo, nogada y granada.', 'tags' => ['nuevo'], 'available' => false]]],
            ['name' => 'Bebidas', 'emoji' => 'local_bar', 'items' => [
                ['name' => 'Agua de jamaica', 'price' => 45, 'priceNote' => '1 litro'],
                ['name' => 'Café de olla', 'price' => 40, 'description' => 'Con piloncillo y canela.'],
                ['name' => 'Margarita de tamarindo', 'price' => 120, 'tags' => ['picante', 'nuevo']]]],
            ['name' => 'Postres', 'emoji' => 'icecream', 'items' => [
                ['name' => 'Flan de cajeta', 'price' => 75], ['name' => 'Churros con chocolate', 'price' => 85, 'priceNote' => 'Orden de 4']]],
        ]]);
        $gorditas = MenuItem::where('page_id', $p->id)->where('name', 'Gorditas de migajas')->value('id');
        $p->update(['promos' => [
            ['title' => 'Martes de gorditas 2x1', 'text' => 'Todos los martes en gorditas de migajas.', 'until' => null, 'image' => null, 'itemId' => $gorditas],
            ['title' => 'Café de olla gratis', 'text' => 'En la compra de cualquier desayuno, de 8 a 11 am.', 'until' => null, 'image' => null, 'itemId' => null]]]);
    }
}
