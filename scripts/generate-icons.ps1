param(
  [string]$Source = "public/mk.png"
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$publicDir = Join-Path $root "public"
$sourcePath = Join-Path $root $Source
$legacySourcePath = Join-Path $root "puplic\mk.png"

if (!(Test-Path $publicDir)) {
  New-Item -ItemType Directory -Path $publicDir | Out-Null
}

if (!(Test-Path $sourcePath) -and (Test-Path $legacySourcePath)) {
  Copy-Item -LiteralPath $legacySourcePath -Destination $sourcePath
}

if (!(Test-Path $sourcePath)) {
  throw "Source icon not found at $sourcePath"
}

Add-Type -AssemblyName System.Drawing

function Save-PngIcon {
  param(
    [System.Drawing.Image]$Image,
    [string]$Path,
    [int]$Size,
    [double]$Scale = 1.0
  )

  $bitmap = New-Object System.Drawing.Bitmap $Size, $Size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)

  try {
    $graphics.Clear([System.Drawing.Color]::Transparent)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $target = [math]::Round($Size * $Scale)
    $ratio = [math]::Min($target / $Image.Width, $target / $Image.Height)
    $width = [math]::Round($Image.Width * $ratio)
    $height = [math]::Round($Image.Height * $ratio)
    $x = [math]::Round(($Size - $width) / 2)
    $y = [math]::Round(($Size - $height) / 2)

    $graphics.DrawImage($Image, $x, $y, $width, $height)
    $bitmap.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $graphics.Dispose()
    $bitmap.Dispose()
  }
}

function Save-Ico {
  param(
    [string[]]$PngPaths,
    [string]$Path
  )

  $pngs = @($PngPaths | ForEach-Object { [System.IO.File]::ReadAllBytes($_) })
  $stream = New-Object System.IO.FileStream($Path, [System.IO.FileMode]::Create)
  $writer = New-Object System.IO.BinaryWriter($stream)

  try {
    $writer.Write([UInt16]0)
    $writer.Write([UInt16]1)
    $writer.Write([UInt16]$pngs.Count)

    $offset = 6 + (16 * $pngs.Count)
    for ($i = 0; $i -lt $pngs.Count; $i++) {
      $fileName = [System.IO.Path]::GetFileNameWithoutExtension($PngPaths[$i])
      $sizeMatch = [regex]::Match($fileName, "\d+")
      $size = [int]$sizeMatch.Value
      $writer.Write([byte]$(if ($size -ge 256) { 0 } else { $size }))
      $writer.Write([byte]$(if ($size -ge 256) { 0 } else { $size }))
      $writer.Write([byte]0)
      $writer.Write([byte]0)
      $writer.Write([UInt16]1)
      $writer.Write([UInt16]32)
      $writer.Write([UInt32]$pngs[$i].Length)
      $writer.Write([UInt32]$offset)
      $offset += $pngs[$i].Length
    }

    foreach ($png in $pngs) {
      $writer.Write($png)
    }
  } finally {
    $writer.Dispose()
    $stream.Dispose()
  }
}

$image = [System.Drawing.Image]::FromFile($sourcePath)

try {
  $sizes = @(16, 32, 48, 72, 96, 128, 144, 152, 167, 180, 192, 256, 384, 512)

  foreach ($size in $sizes) {
    Save-PngIcon -Image $image -Path (Join-Path $publicDir "icon-$size.png") -Size $size
  }

  Copy-Item -LiteralPath $sourcePath -Destination (Join-Path $publicDir "logo.png") -Force
  Copy-Item -LiteralPath (Join-Path $publicDir "icon-180.png") -Destination (Join-Path $publicDir "apple-touch-icon.png") -Force
  Copy-Item -LiteralPath (Join-Path $publicDir "icon-16.png") -Destination (Join-Path $publicDir "favicon-16x16.png") -Force
  Copy-Item -LiteralPath (Join-Path $publicDir "icon-32.png") -Destination (Join-Path $publicDir "favicon-32x32.png") -Force

  Save-PngIcon -Image $image -Path (Join-Path $publicDir "maskable-icon-192.png") -Size 192 -Scale 0.8
  Save-PngIcon -Image $image -Path (Join-Path $publicDir "maskable-icon-512.png") -Size 512 -Scale 0.8

  Save-Ico -PngPaths @(
    (Join-Path $publicDir "favicon-16x16.png"),
    (Join-Path $publicDir "favicon-32x32.png"),
    (Join-Path $publicDir "icon-48.png")
  ) -Path (Join-Path $publicDir "favicon.ico")
} finally {
  $image.Dispose()
}

Write-Host "Generated app icons in public/ from $Source"
