<?php

namespace App\Services;

use App\Support\Files;
use Illuminate\Support\Str;

// Prepara el logo para que se vea bien en el círculo de la mini web:
//   1. Le quita el margen liso (blanco o transparente) que traen muchos logos.
//   2. Si el logo tiene un fondo de un solo color en las orillas (por ejemplo un cuadro azul),
//      rellena todo con ese color. Si no, lo centra sobre blanco con un margen chico.
// Regresa un PNG cuadrado de 512 px, o null si no hay GD o no se pudo leer la imagen.
class LogoCleaner
{
    const SIZE = 512;

    // Qué tan parecidos tienen que ser dos colores para tomarlos como iguales.
    const TOLERANCE = 28;

    public static function clean(string $bytes, bool $onlyIfNeeded = false): ?string
    {
        if (! function_exists('imagecreatefromstring')) {
            return null;
        }

        $image = @imagecreatefromstring($bytes);
        if (! $image) {
            return null;
        }

        imagealphablending($image, true);
        $width = imagesx($image);
        $height = imagesy($image);
        if ($width < 8 || $height < 8) {
            return null;
        }

        // Paso 1: recortar. Lo que se parece al color de las esquinas (o es transparente) es margen.
        $cornerColor = self::cornerColor($image, $width, $height);
        [$x0, $y0, $x1, $y1] = self::contentBox($image, $width, $height, $cornerColor);
        $cropWidth = $x1 - $x0 + 1;
        $cropHeight = $y1 - $y0 + 1;

        if ($cropWidth < 4 || $cropHeight < 4) {
            $x0 = 0;
            $y0 = 0;
            $cropWidth = $width;
            $cropHeight = $height;
        }

        // Paso 2: ver si las orillas del logo recortado son de un solo color.
        $edgeColor = self::edgeColor($image, $x0, $y0, $cropWidth, $cropHeight);

        // Si parece una foto (casi no hubo margen y no hay fondo parejo), la dejo como está.
        $almostNoMargin = $cropWidth > $width * 0.96 && $cropHeight > $height * 0.96;
        if ($onlyIfNeeded && ! $edgeColor && $almostNoMargin) {
            return null;
        }

        $background = $edgeColor ?? [255, 255, 255];
        $margin = $edgeColor ? 0.0 : 0.08;

        $size = self::SIZE;
        $result = imagecreatetruecolor($size, $size);
        imagefill($result, 0, 0, imagecolorallocate($result, $background[0], $background[1], $background[2]));
        imagealphablending($result, true);

        $box = $size * (1 - 2 * $margin);
        $fitScale = min($box / $cropWidth, $box / $cropHeight);   // el logo cabe completo
        $coverScale = max($box / $cropWidth, $box / $cropHeight); // el logo llena todo el cuadro

        // Con fondo de color, el logo llena el cuadro (lo que se corta es del mismo color).
        // Pero si el logo es muy alargado, mejor que se vea completo.
        $isLong = $cropWidth / $cropHeight > 1.25 || $cropHeight / $cropWidth > 1.25;
        if ($edgeColor && ! $isLong) {
            $scale = $coverScale;
        } else {
            $scale = $fitScale;
        }

        $newWidth = (int) round($cropWidth * $scale);
        $newHeight = (int) round($cropHeight * $scale);
        $left = (int) round(($size - $newWidth) / 2);
        $top = (int) round(($size - $newHeight) / 2);

        imagecopyresampled($result, $image, $left, $top, $x0, $y0, $newWidth, $newHeight, $cropWidth, $cropHeight);

        ob_start();
        imagepng($result, null, 6);

        return ob_get_clean();
    }

    // Color de un pixel como [rojo, verde, azul, alpha]. Alpha 0 = opaco, 127 = transparente.
    private static function pixel(\GdImage $image, int $x, int $y): array
    {
        $color = imagecolorat($image, $x, $y);

        if (! imageistruecolor($image)) {
            $info = imagecolorsforindex($image, $color);

            return [$info['red'], $info['green'], $info['blue'], $info['alpha']];
        }

        return [($color >> 16) & 255, ($color >> 8) & 255, $color & 255, ($color >> 24) & 127];
    }

    private static function isSimilar(array $a, array $b): bool
    {
        // Si los dos son casi transparentes, cuentan como iguales.
        if ($a[3] > 100 && $b[3] > 100) {
            return true;
        }

        $difference = abs($a[0] - $b[0]) + abs($a[1] - $b[1]) + abs($a[2] - $b[2]);

        return $difference <= self::TOLERANCE * 2 && abs($a[3] - $b[3]) < 60;
    }

    // Promedio del color de las 4 esquinas.
    private static function cornerColor(\GdImage $image, int $width, int $height): array
    {
        $corners = [
            self::pixel($image, 0, 0),
            self::pixel($image, $width - 1, 0),
            self::pixel($image, 0, $height - 1),
            self::pixel($image, $width - 1, $height - 1),
        ];

        $total = [0, 0, 0, 0];
        foreach ($corners as $color) {
            for ($i = 0; $i < 4; $i++) {
                $total[$i] += $color[$i];
            }
        }

        return [
            (int) round($total[0] / 4),
            (int) round($total[1] / 4),
            (int) round($total[2] / 4),
            (int) round($total[3] / 4),
        ];
    }

    // El rectángulo donde está el logo (todo lo que no es margen).
    // En imágenes grandes no reviso cada pixel, voy saltando unos cuantos para que sea rápido.
    private static function contentBox(\GdImage $image, int $width, int $height, array $background): array
    {
        $step = max(1, (int) floor(max($width, $height) / 400));
        $minX = $width;
        $minY = $height;
        $maxX = -1;
        $maxY = -1;

        for ($y = 0; $y < $height; $y += $step) {
            for ($x = 0; $x < $width; $x += $step) {
                $color = self::pixel($image, $x, $y);
                if ($color[3] > 110 || self::isSimilar($color, $background)) {
                    continue;
                }
                $minX = min($minX, $x);
                $minY = min($minY, $y);
                $maxX = max($maxX, $x);
                $maxY = max($maxY, $y);
            }
        }

        // No encontré nada: uso toda la imagen.
        if ($maxX < 0) {
            return [0, 0, $width - 1, $height - 1];
        }

        return [
            max(0, $minX - $step),
            max(0, $minY - $step),
            min($width - 1, $maxX + $step),
            min($height - 1, $maxY + $step),
        ];
    }

    // Color de las orillas si es parejo (85% de los puntos iguales) y no es blanco. Si no, null.
    private static function edgeColor(\GdImage $image, int $x0, int $y0, int $width, int $height): ?array
    {
        // Tomo 40 puntos de cada orilla.
        $points = [];
        $samples = 40;
        for ($i = 0; $i < $samples; $i++) {
            $x = $x0 + (int) round($i * ($width - 1) / ($samples - 1));
            $y = $y0 + (int) round($i * ($height - 1) / ($samples - 1));
            $points[] = self::pixel($image, $x, $y0 + 1);           // arriba
            $points[] = self::pixel($image, $x, $y0 + $height - 2); // abajo
            $points[] = self::pixel($image, $x0 + 1, $y);           // izquierda
            $points[] = self::pixel($image, $x0 + $width - 2, $y);  // derecha
        }

        $opaque = array_values(array_filter($points, fn ($color) => $color[3] < 40));
        if (count($opaque) < count($points) * 0.85) {
            return null;
        }

        $average = [0, 0, 0];
        foreach ($opaque as $color) {
            for ($i = 0; $i < 3; $i++) {
                $average[$i] += $color[$i];
            }
        }
        for ($i = 0; $i < 3; $i++) {
            $average[$i] = (int) round($average[$i] / count($opaque));
        }

        $similar = 0;
        foreach ($opaque as $color) {
            if (self::isSimilar($color, [...$average, 0])) {
                $similar++;
            }
        }
        if ($similar < count($points) * 0.85) {
            return null;
        }

        // Si es blanco, mejor dejo el fondo blanco con margen.
        if ($average[0] > 235 && $average[1] > 235 && $average[2] > 235) {
            return null;
        }

        return $average;
    }

    // Limpia un logo que ya está en nuestros archivos (.../api/public/files/NOMBRE).
    // Regresa la URL nueva, o null si no es nuestro, no existe o no hacía falta (por ejemplo, una foto).
    public static function cleanStored(?string $url): ?string
    {
        if (! $url || ! preg_match('~/api/public/files/([A-Za-z0-9]{16,64}\.(?:jpe?g|png|webp))$~', $url, $matches)) {
            return null;
        }

        $disk = Files::disk();
        $path = 'uploads/'.$matches[1];
        if (! $disk->exists($path)) {
            return null;
        }

        $cleaned = self::clean($disk->get($path), true);
        if (! $cleaned) {
            return null;
        }

        $newName = Str::random(32).'.png';
        $disk->put('uploads/'.$newName, $cleaned);

        return url('/api/public/files/'.$newName);
    }
}
