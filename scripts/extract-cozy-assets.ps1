<#
.SYNOPSIS
  Copies and slices the 7 uploaded Cozy Bakery / Meadow assets into public/assets/images/
  removing pure-white backgrounds via edge flood-fill.
#>

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $RootDir "public\assets\images"
if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

$SrcDir = "C:\Users\nguye\.gemini\antigravity\brain\69b4c6d3-c20d-46d7-8114-33e71d9345c1\.user_uploaded"
$IconsSheet = Join-Path $SrcDir "media_1797753112358_09050a1d.png"
$BannerImg  = Join-Path $SrcDir "media_1797753123097_8dbb3c6b.png"
$BgImg      = Join-Path $SrcDir "media_1797753128993_bcff8bcb.jpg"
$CookieBtn  = Join-Path $SrcDir "media_1797753136611_b821032d.png"
$PigWinImg  = Join-Path $SrcDir "media_1797753144431_7c2e9fc5.png"
$PigIdleImg = Join-Path $SrcDir "media_1797753150665_490f9e45.png"
$HeartImg   = Join-Path $SrcDir "media_1797753188836_0778932e.png"

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;

public class CozyExtractor
{
    private static bool IsWhiteBg(byte r, byte g, byte b, int minVal)
    {
        return r >= minVal && g >= minVal && b >= minVal;
    }

    public static void ExtractWhiteCutout(string srcPath, int x, int y, int w, int h, string outPath, int minVal, bool trim)
    {
        using (Bitmap src = new Bitmap(srcPath))
        {
            x = Math.Max(0, x);
            y = Math.Max(0, y);
            if (w <= 0) w = src.Width - x;
            if (h <= 0) h = src.Height - y;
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
                if (IsWhiteBg(r, g, b, minVal))
                {
                    isBg[idx] = true;
                    q.Enqueue(idx);
                }
            };

            for (int px = 0; px < w; px++) { enqueueIfBg(px, 0); enqueueIfBg(px, h - 1); }
            for (int py = 0; py < h; py++) { enqueueIfBg(0, py); enqueueIfBg(w - 1, py); }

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

            for (int py = 0; py < h; py++)
            {
                for (int px = 0; px < w; px++)
                {
                    int idx = py * w + px;
                    int off = py * stride + px * 4;
                    if (isBg[idx])
                    {
                        buf[off + 3] = 0;
                    }
                    else
                    {
                        bool adjBg =
                            (px > 0 && isBg[idx - 1]) ||
                            (px < w - 1 && isBg[idx + 1]) ||
                            (py > 0 && isBg[idx - w]) ||
                            (py < h - 1 && isBg[idx + w]);
                        if (adjBg && buf[off] > 215 && buf[off + 1] > 215 && buf[off + 2] > 215)
                        {
                            buf[off + 3] = 80;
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
                        if (buf[py * stride + px * 4 + 3] > 20)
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
                    int pad = 6;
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
}
"@

# 1. Background (portrait meadow)
Copy-Item -Path $BgImg -Destination (Join-Path $OutDir "cozy_bg_meadow.jpg") -Force

# 2. Icons from 2x2 sheet
$sheet = New-Object System.Drawing.Bitmap($IconsSheet)
$hw = [int]($sheet.Width / 2)
$hh = [int]($sheet.Height / 2)
$sheet.Dispose()

[CozyExtractor]::ExtractWhiteCutout($IconsSheet, 0, 0, $hw, $hh, (Join-Path $OutDir "cozy_icon_back.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($IconsSheet, $hw, 0, $hw, $hh, (Join-Path $OutDir "cozy_icon_pause.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($IconsSheet, 0, $hh, $hw, $hh, (Join-Path $OutDir "cozy_icon_speaker.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($IconsSheet, $hw, $hh, $hw, $hh, (Join-Path $OutDir "cozy_icon_star.png"), 238, $true)

# 3. Single cozy assets
[CozyExtractor]::ExtractWhiteCutout($BannerImg,  0, 0, 0, 0, (Join-Path $OutDir "cozy_banner_word.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($CookieBtn,  0, 0, 0, 0, (Join-Path $OutDir "cozy_cookie_btn.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($PigWinImg,  0, 0, 0, 0, (Join-Path $OutDir "cozy_pig_win.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($PigIdleImg, 0, 0, 0, 0, (Join-Path $OutDir "cozy_pig_idle.png"), 238, $true)
[CozyExtractor]::ExtractWhiteCutout($HeartImg,   0, 0, 0, 0, (Join-Path $OutDir "cozy_icon_heart.png"), 238, $true)

Write-Host "Extracted all cozy bakery assets to $OutDir"
Get-ChildItem $OutDir -Filter "cozy_*" | Format-Table Name, Length -AutoSize
