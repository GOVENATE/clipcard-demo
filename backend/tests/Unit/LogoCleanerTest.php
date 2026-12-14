<?php

namespace Tests\Unit;

use App\Services\LogoCleaner;
use PHPUnit\Framework\TestCase;

// El logo sale sin el margen blanco: si tiene fondo de color, ese color llega hasta la orilla.
class LogoCleanerTest extends TestCase
{
    private function png(\GdImage $im): string { ob_start(); imagepng($im); return ob_get_clean(); }
    private function rgb(\GdImage $im, int $x, int $y): array { $c = imagecolorat($im, $x, $y); return [($c >> 16) & 255, ($c >> 8) & 255, $c & 255]; }

    public function test_blue_logo_with_white_margin_fills_to_the_edge(): void
    {
        $a = imagecreatetruecolor(400, 400); imagefill($a, 0, 0, imagecolorallocate($a, 255, 255, 255));
        imagefilledrectangle($a, 40, 40, 359, 359, imagecolorallocate($a, 22, 44, 90));
        imagefilledellipse($a, 200, 200, 140, 90, imagecolorallocate($a, 255, 255, 255));
        $out = imagecreatefromstring(LogoCleaner::clean($this->png($a)));
        $this->assertSame([512, 512], [imagesx($out), imagesy($out)]);
        foreach ([[2, 2], [509, 2], [2, 509], [509, 509], [256, 4]] as [$x, $y]) {
            [$r, $g, $b] = $this->rgb($out, $x, $y);
            $this->assertLessThan(60, $r + $g - 66 + abs($b - 90), "($x,$y) debería ser azul");
        }
    }

    public function test_transparent_logo_is_centered_on_white(): void
    {
        $b = imagecreatetruecolor(500, 300); imagesavealpha($b, true); imagealphablending($b, false);
        imagefill($b, 0, 0, imagecolorallocatealpha($b, 0, 0, 0, 127)); imagealphablending($b, true);
        imagefilledellipse($b, 250, 150, 200, 200, imagecolorallocate($b, 0, 120, 60));
        $out = imagecreatefromstring(LogoCleaner::clean($this->png($b)));
        $this->assertSame([255, 255, 255], $this->rgb($out, 3, 3));
        [$r, $g] = $this->rgb($out, 256, 256);
        $this->assertTrue($g > 100 && $r < 40, 'el centro es el logo verde');
    }

    public function test_photos_are_left_alone_when_only_if_needed(): void
    {
        $c = imagecreatetruecolor(400, 400);
        for ($y = 0; $y < 400; $y++) imageline($c, 0, $y, 399, $y, imagecolorallocate($c, $y % 255, 120, 255 - $y % 255));
        $this->assertNull(LogoCleaner::clean($this->png($c), true));
    }
}
