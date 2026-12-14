<?php

namespace App\Http\Controllers;

use App\Models\Account;
use App\Models\LoyaltyStamp;
use App\Models\Page;
use App\Services\Loyalty;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

// Lealtad desde el panel: configurarla, ver miembros y escanear la tarjeta del cliente para sumar sellos o canjear.
class LoyaltyController extends Controller
{
    // El admin puede ver cualquier página; los demás solo las suyas.
    private function page(Request $request, int $id): Page
    {
        $query = Page::where('id', $id);

        if ($request->user()->role !== 'admin') {
            $accountId = Account::where('user_id', $request->user()->id)->value('id') ?? 0;
            $query->where('account_id', $accountId);
        }

        return $query->firstOrFail();
    }

    private function settingsOf(Page $page): array
    {
        return [
            'on' => (bool) ($page->sections['loyalty'] ?? false),
            'goal' => Loyalty::goal($page),
            'reward' => $page->loyalty['reward'] ?? null,
            'community' => Loyalty::community($page),
            'publicId' => Loyalty::publicId($page),
        ];
    }

    public function show(Request $request, int $id)
    {
        $page = $this->page($request, $id);

        $members = LoyaltyStamp::where('page_id', $page->id)
            ->whereNotNull('token')
            ->orderByDesc('last_stamp_at')
            ->orderByDesc('id')
            ->limit(500)
            ->get();

        $membersData = [];
        foreach ($members as $member) {
            $membersData[] = Loyalty::member($page, $member);
        }

        return [
            'settings' => $this->settingsOf($page),
            'members' => $membersData,
            'totals' => [
                'members' => $members->count(),
                'stamps' => (int) LoyaltyStamp::where('page_id', $page->id)->sum('stamps'),
                'rewards' => (int) LoyaltyStamp::where('page_id', $page->id)->sum('rewards'),
            ],
        ];
    }

    public function settings(Request $request, int $id)
    {
        $page = $this->page($request, $id);

        $data = $request->validate([
            'on' => 'required|boolean',
            // Mínimo 4, porque al unirse ya le regalamos 2 sellos.
            'goal' => 'required|integer|between:4,30',
            'reward' => 'required_if:on,true|nullable|string|max:120',
            'community' => ['nullable', 'string', 'max:200', 'regex:#^https://chat\.whatsapp\.com/[A-Za-z0-9]+/?$#'],
        ], [
            'community.regex' => 'Pega el link de invitación de tu Comunidad (empieza con https://chat.whatsapp.com/).',
        ]);

        $sections = $page->sections ?? [];
        $sections['loyalty'] = $data['on'];

        $page->update([
            'sections' => $sections,
            'loyalty' => [
                'goal' => $data['goal'],
                'reward' => ($data['reward'] ?? null) ?: null,
                'community' => ($data['community'] ?? null) ?: null,
                'pin' => null,
            ],
        ]);

        return $this->settingsOf($page->fresh());
    }

    private function member(Page $page, string $token): LoyaltyStamp
    {
        $member = LoyaltyStamp::where('page_id', $page->id)
            ->where('token', strtoupper($token))
            ->first();

        if (! $member) {
            abort(response()->json(['message' => 'Esta tarjeta no es de tu negocio o no existe.'], 404));
        }

        return $member;
    }

    public function scan(Request $request, int $id, string $token)
    {
        $page = $this->page($request, $id);

        return Loyalty::member($page, $this->member($page, $token));
    }

    // $action es "stamp" (sumar sello) o "redeem" (canjear el premio).
    public function act(Request $request, int $id, string $token, string $action)
    {
        $page = $this->page($request, $id);
        $member = $this->member($page, $token);

        $levelUp = null;
        if ($action === 'stamp') {
            Loyalty::stamp($page, $member, 'token');
        } else {
            $levelUp = Loyalty::redeem($page, $member, 'token')->levelUp;
        }

        return [...Loyalty::member($page, $member->fresh()), 'levelUp' => $levelUp];
    }

    // Descarga los miembros en CSV (por ejemplo, para agregarlos a la Comunidad de WhatsApp).
    public function export(Request $request, int $id)
    {
        $page = $this->page($request, $id);
        $members = LoyaltyStamp::where('page_id', $page->id)
            ->whereNotNull('token')
            ->orderBy('id')
            ->get();

        $file = fopen('php://temp', 'r+');
        fwrite($file, "\xEF\xBB\xBF"); // BOM para que Excel lea bien los acentos
        fputcsv($file, ['Nombre', 'WhatsApp', 'Sellos', 'Tarjetas llenas', 'Nivel', 'Se unió']);

        foreach ($members as $member) {
            $joined = $member->joined_at ?? $member->created_at;
            fputcsv($file, [
                $member->name,
                '+52'.$member->phone,
                $member->stamps,
                $member->rewards,
                Loyalty::level((int) $member->rewards)['name'],
                $joined?->format('Y-m-d'),
            ]);
        }

        rewind($file);
        $csv = stream_get_contents($file);
        $fileName = 'miembros-lealtad-'.Str::slug($page->name).'.csv';

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$fileName}\"",
        ]);
    }
}
