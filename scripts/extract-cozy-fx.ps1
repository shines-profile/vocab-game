$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $RootDir "public\assets\images"
$Sheet = "C:\Users\nguye\.gemini\antigravity\brain\69b4c6d3-c20d-46d7-8114-33e71d9345c1\.user_uploaded\media_1797754354173_57ed7b91.png"

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;

public class FxExtractor {
    public static void CutCell(Bitmap src, int col, int row, string outPath) {
        int cw = src.Width / 4;
        int ch = src.Height / 4;
        int x = col * cw;
        int y = row * ch;
        Bitmap dst = new Bitmap(cw, ch, PixelFormat.Format32bppArgb);
        using (Graphics g = Graphics.FromImage(dst)) {
            g.DrawImage(src, new Rectangle(0, 0, cw, ch), new Rectangle(x, y, cw, ch), GraphicsUnit.Pixel);
        }
        BitmapData data = dst.LockBits(new Rectangle(0, 0, cw, ch), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        int stride = data.Stride;
        byte[] buf = new byte[stride * ch];
        System.Runtime.InteropServices.Marshal.Copy(data.Scan0, buf, 0, buf.Length);
        bool[] visited = new bool[cw * ch];
        Queue<int> q = new Queue<int>();
        Action<int, int> enq = (px, py) => {
            int idx = py * cw + px;
            if (visited[idx]) return;
            visited[idx] = true;
            int off = py * stride + px * 4;
            if (buf[off] >= 242 && buf[off+1] >= 242 && buf[off+2] >= 242) {
                buf[off+3] = 0;
                q.Enqueue(idx);
            }
        };
        for (int px = 0; px < cw; px++) { enq(px, 0); enq(px, ch - 1); }
        for (int py = 0; py < ch; py++) { enq(0, py); enq(cw - 1, py); }
        while (q.Count > 0) {
            int cur = q.Dequeue();
            int cx = cur % cw, cy = cur / cw;
            if (cx > 0) enq(cx - 1, cy);
            if (cx < cw - 1) enq(cx + 1, cy);
            if (cy > 0) enq(cx, cy - 1);
            if (cy < ch - 1) enq(cx, cy + 1);
        }
        System.Runtime.InteropServices.Marshal.Copy(buf, 0, data.Scan0, buf.Length);
        dst.UnlockBits(data);
        dst.Save(outPath, ImageFormat.Png);
        dst.Dispose();
    }
}
"@

$bmp = New-Object System.Drawing.Bitmap($Sheet)
# Row 0
[FxExtractor]::CutCell($bmp, 0, 0, (Join-Path $OutDir "cozy_fx_bubble_pair.png"))
[FxExtractor]::CutCell($bmp, 3, 0, (Join-Path $OutDir "cozy_fx_sprinkles.png"))
# Row 1
[FxExtractor]::CutCell($bmp, 0, 1, (Join-Path $OutDir "cozy_fx_bubble_single.png"))
[FxExtractor]::CutCell($bmp, 3, 1, (Join-Path $OutDir "cozy_fx_splash.png"))
# Row 2
[FxExtractor]::CutCell($bmp, 2, 2, (Join-Path $OutDir "cozy_fx_star_sprinkles.png"))
[FxExtractor]::CutCell($bmp, 3, 2, (Join-Path $OutDir "cozy_fx_sparkle_pink.png"))
# Row 3
[FxExtractor]::CutCell($bmp, 0, 3, (Join-Path $OutDir "cozy_fx_confetti.png"))
[FxExtractor]::CutCell($bmp, 1, 3, (Join-Path $OutDir "cozy_fx_crumbs.png"))
[FxExtractor]::CutCell($bmp, 2, 3, (Join-Path $OutDir "cozy_fx_burst_gold.png"))
[FxExtractor]::CutCell($bmp, 3, 3, (Join-Path $OutDir "cozy_fx_sparkle_gold.png"))
$bmp.Dispose()

Get-ChildItem $OutDir -Filter "cozy_fx_*" | Format-Table Name, Length -AutoSize
