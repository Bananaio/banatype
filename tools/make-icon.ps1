# Draws src\host\banatype.ico. Only needed when the icon's design changes.
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\src\host\banatype.ico'
$images = foreach ($size in 16, 24, 32, 48, 64, 256) {
    $bmp = New-Object Drawing.Bitmap $size, $size
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.ScaleTransform($size / 24, $size / 24)
    $key = New-Object Drawing.Drawing2D.GraphicsPath
    $key.AddArc(0.5, 0.5, 10, 10, 180, 90); $key.AddArc(13.5, 0.5, 10, 10, 270, 90)
    $key.AddArc(13.5, 13.5, 10, 10, 0, 90); $key.AddArc(0.5, 13.5, 10, 10, 90, 90); $key.CloseFigure()
    $g.FillPath((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#23422c'))), $key)
    $fruit = New-Object Drawing.Drawing2D.GraphicsPath
    $fruit.AddBezier(5.2, 3.6, 4.9, 12.2, 10.2, 19.2, 19.5, 19.8)
    $fruit.AddBezier(19.5, 19.8, 21, 19.9, 21.8, 18.1, 20.6, 17.2)
    $fruit.AddBezier(20.6, 17.2, 14.8, 14.6, 11, 10.3, 9.4, 4.2); $fruit.CloseFigure()
    $g.FillPath((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#ffce1f'))), $fruit)
    $stem = [Drawing.PointF[]]@((New-Object Drawing.PointF 4.9, 2.2), (New-Object Drawing.PointF 8.7, 1.8), (New-Object Drawing.PointF 9.6, 4.7), (New-Object Drawing.PointF 5.1, 5.1))
    $g.FillPolygon((New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#c79a3a'))), $stem)
    $g.Dispose()
    $ms = New-Object IO.MemoryStream
    $bmp.Save($ms, [Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
    [pscustomobject]@{ Size = $size; Bytes = $ms.ToArray() }
}
$w = New-Object IO.BinaryWriter ([IO.File]::Create($out))
$w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$images.Count)
$offset = 6 + 16 * $images.Count
foreach ($i in $images) {
    $w.Write([byte]($i.Size % 256)); $w.Write([byte]($i.Size % 256)); $w.Write([uint16]0)
    $w.Write([uint16]1); $w.Write([uint16]32); $w.Write([uint32]$i.Bytes.Length); $w.Write([uint32]$offset)
    $offset += $i.Bytes.Length
}
foreach ($i in $images) { $w.Write($i.Bytes) }
$w.Close()
