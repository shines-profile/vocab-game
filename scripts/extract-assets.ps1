<#
.SYNOPSIS
  Extracts sprite assets from the uploaded Sci-Fi Space sprite sheet JPG into
  public/assets/images/ with fast edge flood-fill checkerboard removal.
#>

param(
  [string]$SourceImage = "C:\Users\nguye\.gemini\antigravity\brain\69b4c6d3-c20d-46d7-8114-33e71d9345c1\.user_uploaded\media_1797752107578_8e2adcf4.jpg"
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $RootDir "public\assets\images"
if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;

public class SpriteExtractor
{
    private static bool IsCheckerBg(byte r, byte g, byte b, int satTol, int minVal)
    {
        int max = Math.Max(r, Math.Max(g, b));
        int min = Math.Min(r, Math.Min(g, b));
        return (max - min) <= satTol && min >= minVal;
    }

    public static void CropSolid(Bitmap src, int x, int y, int w, int h, string outPath)
    {
        x = Math.Max(0, x);
        y = Math.Max(0, y);
        w = Math.Min(w, src.Width - x);
        h = Math.Min(h, src.Height - y);
        using (Bitmap dst = new Bitmap(w, h, PixelFormat.Format32bppArgb))
        {
            using (Graphics g = Graphics.FromImage(dst))
            {
                g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
            }
            dst.Save(outPath, ImageFormat.Png);
        }
    }

    public static void ExtractCutout(Bitmap src, int x, int y, int w, int h, string outPath, int satTol, int minVal, bool trim)
    {
        x = Math.Max(0, x);
        y = Math.Max(0, y);
        w = Math.Min(w, src.Width - x);
        h = Math.Min(h, src.Height - y);

        Bitmap dst = new Bitmap(w, h, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(dst))
        {
            g.DrawImage(src, new Rectangle(0, 0, w, h), new Rectangle(x, y, w, h), GraphicsUnit.Pixel);
        }

        BitmapData data = dst.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] buf = new byte[stride * h];
        System.Runtime.InteropServices.Marshal.Copy(data.Scan0, buf, 0, buf.Length);

        bool[] visited = new bool[w * h];
        bool[] isBg = new bool[w * h];
        Queue<int> q = new Queue<int>(w * 4);

        Action<int, int> enqueueIfBg = (px, py) =>
        {
            int idx = py * w + px;
            if (visited[idx]) return;
            visited[idx] = true;
            int off = py * stride + px * 4;
            byte b = buf[off];
            byte g = buf[off + 1];
            byte r = buf[off + 2];
            if (IsCheckerBg(r, g, b, satTol, minVal))
            {
                isBg[idx] = true;
                q.Enqueue(idx);
            }
        };

        // Seed flood-fill from all 4 borders
        for (int px = 0; px < w; px++)
        {
            enqueueIfBg(px, 0);
            enqueueIfBg(px, h - 1);
        }
        for (int py = 0; py < h; py++)
        {
            enqueueIfBg(0, py);
            enqueueIfBg(w - 1, py);
        }

        // BFS 4-connected
        while (q.Count > 0)
        {
            int cur = q.Dequeue();
            int cx = cur % w;
            int cy = cur / w;
            if (cx > 0) enqueueIfBg(cx - 1, cy);
            if (cx < w - 1) enqueueIfBg(cx + 1, cy);
            if (cy > 0) enqueueIfBg(cx, cy - 1);
            if (cy < h - 1) enqueueIfBg(cx, cy + 1);
        }

        // Also clear enclosed checkerboard pockets that are bright gray/white? No, robots have white armor!
        // Only apply anti-aliasing halo reduction for pixels touching removed background
        for (int py = 0; py < h; py++)
        {
            for (int px = 0; px < w; px++)
            {
                int idx = py * w + px;
                int off = py * stride + px * 4;
                if (isBg[idx])
                {
                    buf[off + 3] = 0; // transparent
                }
                else
                {
                    // Check if adjacent to background & low-sat bright pixel (halo)
                    bool adjBg =
                        (px > 0 && isBg[idx - 1]) ||
                        (px < w - 1 && isBg[idx + 1]) ||
                        (py > 0 && isBg[idx - w]) ||
                        (py < h - 1 && isBg[idx + w]);
                    if (adjBg)
                    {
                        byte b = buf[off];
                        byte g = buf[off + 1];
                        byte r = buf[off + 2];
                        int max = Math.Max(r, Math.Max(g, b));
                        int min = Math.Min(r, Math.Min(g, b));
                        if ((max - min) <= satTol + 14 && min >= minVal - 30)
                        {
                            buf[off + 3] = 60;
                        }
                    }
                }
            }
        }

        System.Runtime.InteropServices.Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        dst.UnlockBits(data);

        if (trim)
        {
            int minX = w, minY = h, maxX = 0, maxY = 0;
            for (int py = 0; py < h; py++)
            {
                for (int px = 0; px < w; px++)
                {
                    int off = py * stride + px * 4;
                    if (buf[off + 3] > 20)
                    {
                        if (px < minX) minX = px;
                        if (px > maxX) maxX = px;
                        if (py < minY) minY = py;
                        if (py > maxY) maxY = py;
                    }
                }
            }
            if (maxX >= minX && maxY >= minY)
            {
                int pad = 4;
                minX = Math.Max(0, minX - pad);
                minY = Math.Max(0, minY - pad);
                maxX = Math.Min(w - 1, maxX + pad);
                maxY = Math.Min(h - 1, maxY + pad);
                int tw = maxX - minX + 1;
                int th = maxY - minY + 1;
                using (Bitmap trimmed = new Bitmap(tw, th, PixelFormat.Format32bppArgb))
                {
                    using (Graphics g = Graphics.FromImage(trimmed))
                    {
                        g.DrawImage(dst, new Rectangle(0, 0, tw, th), new Rectangle(minX, minY, tw, th), GraphicsUnit.Pixel);
                    }
                    trimmed.Save(outPath, ImageFormat.Png);
                }
                dst.Dispose();
                return;
            }
        }

        dst.Save(outPath, ImageFormat.Png);
        dst.Dispose();
    }
}
"@

$src = New-Object System.Drawing.Bitmap($SourceImage)

# 1. Clean solid backgrounds (inset slightly inside rounded corners so zero checkerboard!)
[SpriteExtractor]::CropSolid($src, 22, 356, 594, 174, (Join-Path $OutDir "bg_space_sky.png"))
[SpriteExtractor]::CropSolid($src, 640, 356, 492, 174, (Join-Path $OutDir "bg_planets_far.png"))
[SpriteExtractor]::CropSolid($src, 22, 551, 1110, 150, (Join-Path $OutDir "bg_lunar_ground.png"))

# 2. Robot mascots & Star drone (cutout with flood-fill alpha)
[SpriteExtractor]::ExtractCutout($src, 0, 0, 276, 344, (Join-Path $OutDir "robot_idle.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 275, 0, 280, 344, (Join-Path $OutDir "robot_win.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 560, 0, 260, 344, (Join-Path $OutDir "robot_sad.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 818, 70, 220, 270, (Join-Path $OutDir "drone_star_hint.png"), 28, 155, $true)

# 3. Hex buttons (cutout)
[SpriteExtractor]::ExtractCutout($src, 1054, 192, 144, 154, (Join-Path $OutDir "hex_button_normal.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 1190, 192, 134, 154, (Join-Path $OutDir "hex_button_correct.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 1314, 192, 140, 154, (Join-Path $OutDir "hex_button_wrong.png"), 28, 155, $true)

# 4. HUD / Badge reference cutouts (note: UI renders clean dynamic frames so text never collides)
[SpriteExtractor]::ExtractCutout($src, 1030, 8, 424, 120, (Join-Path $OutDir "badge_vietnamese_word.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 1454, 8, 214, 88, (Join-Path $OutDir "hud_star_counter.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 1454, 94, 214, 100, (Join-Path $OutDir "hud_shield_lives.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 1454, 192, 214, 108, (Join-Path $OutDir "hud_timer_capsule.png"), 28, 155, $true)

# 5. Bonus decorative sci-fi props from bottom row
[SpriteExtractor]::ExtractCutout($src, 1434, 632, 235, 244, (Join-Path $OutDir "deco_portal.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 426, 738, 148, 112, (Join-Path $OutDir "deco_trophy.png"), 28, 155, $true)
[SpriteExtractor]::ExtractCutout($src, 922, 740, 102, 112, (Join-Path $OutDir "deco_rocket.png"), 28, 155, $true)

$src.Dispose()
Write-Host "Extracted all sprite assets to $OutDir"
Get-ChildItem $OutDir | Format-Table Name, Length -AutoSize
