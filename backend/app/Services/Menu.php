<?php

namespace App\Services;

use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Page;
use Illuminate\Support\Facades\DB;

// Menú digital de una página: leerlo, guardarlo desde el editor e importar categorías (por ejemplo, de una plantilla).
class Menu
{
    const MAX_CATEGORIES = 30;
    const MAX_ITEMS = 300;

    // Al importar no vienen ids porque todo es nuevo.
    public static function rules(bool $import = false): array
    {
        $rules = [];
        if (! $import) {
            $rules['categories.*.id'] = 'nullable|integer';
            $rules['categories.*.items.*.id'] = 'nullable|integer';
        }

        return [
            ...$rules,
            'categories' => 'present|array|max:'.self::MAX_CATEGORIES,
            'categories.*.name' => 'required|string|max:60',
            'categories.*.emoji' => 'nullable|string|max:16',
            'categories.*.visible' => 'nullable|boolean',
            'categories.*.items' => 'nullable|array|max:'.self::MAX_ITEMS,
            'categories.*.items.*.name' => 'required|string|max:100',
            'categories.*.items.*.description' => 'nullable|string|max:400',
            'categories.*.items.*.price' => 'nullable|numeric|min:0|max:9999999',
            'categories.*.items.*.priceNote' => 'nullable|string|max:60',
            'categories.*.items.*.image' => ['nullable', 'url', 'max:2000', Page::ownFile()],
            'categories.*.items.*.tags' => 'nullable|array|max:'.MenuItem::MAX_TAGS,
            'categories.*.items.*.tags.*' => ['string', 'max:30', 'regex:'.MenuItem::CUSTOM_TAG],
            'categories.*.items.*.available' => 'nullable|boolean',
            'categories.*.items.*.featured' => 'nullable|boolean',
        ];
    }

    // Todo el menú para el editor. Con $public = true solo sale lo visible y sin categorías vacías.
    public static function get(Page $page, bool $public = false): array
    {
        $query = MenuCategory::where('page_id', $page->id);
        if ($public) {
            $query->where('visible', true);
        }
        $categories = $query->with('items')->orderBy('position')->orderBy('id')->get();

        $result = [];
        foreach ($categories as $category) {
            $items = $category->items->map->toApi()->values()->all();

            if ($public) {
                if (! $items) {
                    continue;
                }
                $result[] = [
                    'id' => $category->id,
                    'name' => $category->name,
                    'emoji' => $category->emoji,
                    'items' => $items,
                ];
            } else {
                $result[] = [
                    'id' => $category->id,
                    'name' => $category->name,
                    'emoji' => $category->emoji,
                    'visible' => $category->visible,
                    'items' => $items,
                ];
            }
        }

        return ['categories' => $result];
    }

    private static function checkItemLimit(array $categories, int $alreadySaved = 0): void
    {
        $total = $alreadySaved;
        foreach ($categories as $category) {
            $total += count($category['items'] ?? []);
        }

        if ($total > self::MAX_ITEMS) {
            abort(response()->json(['message' => 'El menú puede tener hasta '.self::MAX_ITEMS.' platillos.'], 422));
        }
    }

    // Limpia las etiquetas: quita espacios de más y repetidas (sin importar mayúsculas).
    private static function cleanTags(array $tags): array
    {
        $clean = [];
        $seen = [];

        foreach ($tags as $tag) {
            $tag = trim(preg_replace('/\s+/u', ' ', (string) $tag) ?? '');
            $lower = mb_strtolower($tag);
            if ($tag === '' || isset($seen[$lower])) {
                continue;
            }
            $seen[$lower] = true;
            $clean[] = $tag;
            if (count($clean) === MenuItem::MAX_TAGS) {
                break;
            }
        }

        return $clean;
    }

    // Convierte un platillo del formulario a columnas de la base de datos.
    private static function itemColumns(array $item, int $position): array
    {
        $price = null;
        if (isset($item['price']) && $item['price'] !== '') {
            $price = round((float) $item['price'], 2);
        }

        return [
            'name' => trim($item['name']),
            'description' => trim((string) ($item['description'] ?? '')) ?: null,
            'price' => $price,
            'price_note' => trim((string) ($item['priceNote'] ?? '')) ?: null,
            'image' => ($item['image'] ?? null) ?: null,
            'tags' => self::cleanTags($item['tags'] ?? []),
            'available' => (bool) ($item['available'] ?? true),
            'featured' => (bool) ($item['featured'] ?? false),
            'position' => $position,
        ];
    }

    // Guarda el menú tal como lo deja el editor:
    // actualiza lo que ya tenía id, crea lo nuevo y borra lo que ya no viene.
    public static function save(Page $page, array $data): array
    {
        self::checkItemLimit($data['categories']);

        DB::transaction(function () use ($page, $data) {
            $keepCategoryIds = [];
            $keepItemIds = [];

            foreach (array_values($data['categories']) as $categoryPosition => $categoryData) {
                $columns = [
                    'name' => trim($categoryData['name']),
                    'emoji' => ($categoryData['emoji'] ?? null) ?: null,
                    'visible' => (bool) ($categoryData['visible'] ?? true),
                    'position' => $categoryPosition,
                ];

                $category = null;
                if (! empty($categoryData['id'])) {
                    $category = MenuCategory::where('page_id', $page->id)->find($categoryData['id']);
                }
                if ($category) {
                    $category->update($columns);
                } else {
                    $category = MenuCategory::create([...$columns, 'page_id' => $page->id]);
                }
                $keepCategoryIds[] = $category->id;

                foreach (array_values($categoryData['items'] ?? []) as $itemPosition => $itemData) {
                    $columns = [...self::itemColumns($itemData, $itemPosition), 'category_id' => $category->id];

                    $item = null;
                    if (! empty($itemData['id'])) {
                        $item = MenuItem::where('page_id', $page->id)->find($itemData['id']);
                    }
                    if ($item) {
                        $item->update($columns);
                    } else {
                        $item = MenuItem::create([...$columns, 'page_id' => $page->id]);
                    }
                    $keepItemIds[] = $item->id;
                }
            }

            // Uso [0] si la lista está vacía, porque whereNotIn con [] no borra nada.
            MenuItem::where('page_id', $page->id)->whereNotIn('id', $keepItemIds ?: [0])->delete();
            MenuCategory::where('page_id', $page->id)->whereNotIn('id', $keepCategoryIds ?: [0])->delete();
        });

        return self::get($page);
    }

    // Agrega categorías y platillos al menú que ya existe.
    // Si ya hay una categoría con el mismo nombre, los platillos se agregan ahí.
    public static function import(Page $page, array $data): array
    {
        $savedItems = MenuItem::where('page_id', $page->id)->count();
        self::checkItemLimit($data['categories'], $savedItems);

        DB::transaction(function () use ($page, $data) {
            $categoryPosition = (int) MenuCategory::where('page_id', $page->id)->max('position');

            foreach ($data['categories'] as $categoryData) {
                $name = trim($categoryData['name']);
                $category = MenuCategory::where('page_id', $page->id)
                    ->whereRaw('lower(name) = ?', [mb_strtolower($name)])
                    ->first();

                if (! $category) {
                    if (MenuCategory::where('page_id', $page->id)->count() >= self::MAX_CATEGORIES) {
                        abort(response()->json(['message' => 'El menú puede tener hasta '.self::MAX_CATEGORIES.' categorías.'], 422));
                    }
                    $categoryPosition++;
                    $category = MenuCategory::create([
                        'page_id' => $page->id,
                        'name' => $name,
                        'emoji' => ($categoryData['emoji'] ?? null) ?: null,
                        'position' => $categoryPosition,
                    ]);
                }

                $itemPosition = (int) MenuItem::where('category_id', $category->id)->max('position');
                foreach ($categoryData['items'] ?? [] as $itemData) {
                    $itemPosition++;
                    MenuItem::create([
                        ...self::itemColumns($itemData, $itemPosition),
                        'page_id' => $page->id,
                        'category_id' => $category->id,
                    ]);
                }
            }
        });

        return self::get($page);
    }

    // Si hay al menos un platillo disponible en una categoría visible.
    public static function hasItems(Page $page): bool
    {
        $visibleCategories = MenuCategory::where('page_id', $page->id)->where('visible', true)->select('id');

        return MenuItem::where('page_id', $page->id)
            ->where('available', true)
            ->whereIn('category_id', $visibleCategories)
            ->exists();
    }
}
