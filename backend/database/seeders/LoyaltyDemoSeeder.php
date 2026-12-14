<?php

namespace Database\Seeders;

use App\Models\Account;
use App\Models\Card;
use App\Models\LoyaltyStamp;
use App\Models\Page;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

// Solo local: Café Aurora (DEMO01) con el programa de lealtad prendido y miembros falsos,
// para las capturas del "Manual de Lealtad". Correr después de LandingDemoSeeder:
// php artisan db:seed --class=LoyaltyDemoSeeder
// Acceso de prueba: demo-menu@clipcard.test / CafeAurora2026
class LoyaltyDemoSeeder extends Seeder
{
    public function run(): void
    {
        abort_if(app()->environment('production'), 403);
        $page = Page::findOrFail(Card::where('public_id', 'DEMO01')->value('page_id'));
        $page->update([
            'sections' => [...($page->sections ?? []), 'loyalty' => true],
            'loyalty' => ['goal' => 8, 'reward' => 'Un café americano gratis', 'community' => 'https://chat.whatsapp.com/CafeAuroraDemo2026', 'pin' => null],
        ]);
        $acc = Account::findOrFail($page->account_id);
        $acc->update(['name' => 'Café Aurora']);
        User::whereKey($acc->user_id)->update(['name' => 'Laura Méndez', 'password' => Hash::make('CafeAurora2026'), 'must_change_password' => false]);

        LoyaltyStamp::where('page_id', $page->id)->delete();
        $members = [
            ['Mariana López', '4421112233', 8, 0, 30],
            ['Carlos Ruiz', '4422223344', 5, 1, 26],
            ['Sofía Hernández', '4423334455', 3, 3, 8],
            ['Diego Torres', '4424445566', 6, 0, 50],
            ['Valeria Gómez', '4425556677', 2, 0, 72],
            ['Andrés Castillo', '4426667788', 7, 2, 30],
        ];
        foreach ($members as [$name, $phone, $stamps, $rewards, $hoursAgo]) {
            $row = LoyaltyStamp::create(['page_id' => $page->id, 'name' => $name, 'phone' => $phone, 'stamps' => $stamps, 'rewards' => $rewards,
                'last_stamp_at' => now()->subHours($hoursAgo), 'joined_at' => now()->subDays(20 + $rewards * 10)]);
            $row->ensureToken();
        }
    }
}
