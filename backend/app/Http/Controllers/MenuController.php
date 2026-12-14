<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\Page;
use App\Services\Menu;
use Illuminate\Http\Request;

// Editar el menú digital. El dueño edita el de sus páginas y el admin el de cualquiera.
class MenuController extends Controller
{
    private function page(Request $request, int $id): Page
    {
        $query = Page::where('id', $id);

        if ($request->user()->role !== 'admin') {
            $accountId = Account::where('user_id', $request->user()->id)->value('id') ?? 0;
            $query->where('account_id', $accountId);
        }

        return $query->firstOrFail();
    }

    public function show(Request $request, int $id)
    {
        return Menu::get($this->page($request, $id));
    }

    public function save(Request $request, int $id)
    {
        $page = $this->page($request, $id);
        $data = $request->validate(Menu::rules());

        return Menu::save($page, $data);
    }

    public function import(Request $request, int $id)
    {
        $page = $this->page($request, $id);
        $data = $request->validate(Menu::rules(true));

        return Menu::import($page, $data);
    }
}
