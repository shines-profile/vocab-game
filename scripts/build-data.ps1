<#
.SYNOPSIS
  Parses the 3 TOEIC CSV files into normalized JSON (src/data/toeic_vocab.json)
  and a zero-CORS JS bundle (src/data/toeic_vocab.js) for direct file:// playback.

.USAGE
  powershell -ExecutionPolicy Bypass -File scripts/build-data.ps1
#>

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $RootDir "src\data"
if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

$PackConfigs = @(
  @{
    id          = "pack1"
    number      = 1
    file        = "chamtoeic_tu_vung (1).csv"
    title       = "Gói 1 · Khởi hành"
    subtitle    = "Từ vựng cơ bản & Part 1"
    badge       = "CẤP ĐỘ 1"
    accentColor = "#22d3ee"
    planet      = "Trạm Sao Thủy"
  },
  @{
    id          = "pack2"
    number      = 2
    file        = "chamtoeic_tu_vung (2).csv"
    title       = "Gói 2 · Quỹ đạo"
    subtitle    = "Từ vựng giao tiếp & công sở"
    badge       = "CẤP ĐỘ 2"
    accentColor = "#818cf8"
    planet      = "Vành Đai Titan"
  },
  @{
    id          = "pack3"
    number      = 3
    file        = "chamtoeic_tu_vung (3).csv"
    title       = "Gói 3 · Liên thiên hà"
    subtitle    = "Từ vựng nâng cao & chuyên sâu"
    badge       = "CẤP ĐỘ 3"
    accentColor = "#c084fc"
    planet      = "Tinh Vân Aurora"
  }
)

function Clean-Text([string]$s) {
  if ($null -eq $s) { return "" }
  # Collapse internal whitespace and trim
  return ($s -replace '\s+', ' ').Trim()
}

function Clean-Pos([string]$s) {
  $val = Clean-Text $s
  # Remove single scraped artifact "r" from source CSV
  if ($val -eq "r" -or $val -eq "(r)") { return "" }
  return $val
}

function Get-LessonOrder([string]$lessonName) {
  if ($lessonName -match '(\d+)') {
    return [int]$Matches[1]
  }
  return 999
}

function Get-LessonDisplayName([string]$lessonName) {
  # Convert "Lesson 01 (27)" -> "Lesson 01"
  return (Clean-Text ($lessonName -replace '\s*\(\d+\)\s*$', ''))
}

$PacksOut = @()
$TotalValid = 0
$TotalDropped = 0

foreach ($cfg in $PackConfigs) {
  $CsvPath = Join-Path $RootDir $cfg.file
  if (-not (Test-Path $CsvPath)) {
    Write-Warning "Missing CSV file: $CsvPath"
    continue
  }

  $Rows = Import-Csv -Path $CsvPath -Encoding UTF8
  $Dropped = 0
  $Deduped = 0
  $LessonMap = [ordered]@{}

  foreach ($Row in $Rows) {
    $LessonRaw = Clean-Text $Row."Lesson"
    $Word = Clean-Text $Row."Từ vựng"
    $Ipa = Clean-Text $Row."Phiên âm"
    $Pos = Clean-Pos $Row."Loại từ"
    $Meaning = Clean-Text $Row."Nghĩa tiếng Việt"
    $ExEn = Clean-Text $Row."Ví dụ (EN)"
    $ExVi = Clean-Text $Row."Nghĩa ví dụ (VI)"

    # Filter out rows missing vocabulary or Vietnamese meaning
    if ([string]::IsNullOrWhiteSpace($Word) -or [string]::IsNullOrWhiteSpace($Meaning)) {
      $Dropped++
      continue
    }

    if ([string]::IsNullOrWhiteSpace($LessonRaw)) {
      $LessonRaw = "Lesson 01"
    }

    $LessonKey = Get-LessonDisplayName $LessonRaw
    if (-not $LessonMap.Contains($LessonKey)) {
      $LessonMap[$LessonKey] = @{
        id       = ("{0}_{1}" -f $cfg.id, ($LessonKey.ToLower() -replace '[^a-z0-9]+', '_'))
        title    = $LessonKey
        rawTitle = $LessonRaw
        order    = Get-LessonOrder $LessonKey
        seen     = @{}
        words    = New-Object System.Collections.ArrayList
      }
    }

    $NormKey = $Word.ToLower()
    if ($LessonMap[$LessonKey].seen.ContainsKey($NormKey)) {
      $Deduped++
      continue
    }
    $LessonMap[$LessonKey].seen[$NormKey] = $true

    $ItemObj = [ordered]@{
      id      = ("{0}_{1}_{2}" -f $cfg.id, $LessonMap[$LessonKey].order, ($LessonMap[$LessonKey].words.Count + 1))
      word    = $Word
      ipa     = $Ipa
      pos     = $Pos
      meaning = $Meaning
      exEn    = $ExEn
      exVi    = $ExVi
    }
    [void]$LessonMap[$LessonKey].words.Add($ItemObj)
  }

  $SortedLessons = $LessonMap.Values | Sort-Object { $_.order }, { $_.title } | ForEach-Object {
    [ordered]@{
      id        = $_.id
      title     = $_.title
      order     = $_.order
      wordCount = $_.words.Count
      words     = @($_.words)
    }
  }

  $PackWordCount = 0
  foreach ($ls in $SortedLessons) { $PackWordCount += $ls["wordCount"] }

  $TotalValid += $PackWordCount
  $TotalDropped += $Dropped

  $PacksOut += [ordered]@{
    id          = $cfg.id
    number      = $cfg.number
    sourceFile  = $cfg.file
    title       = $cfg.title
    subtitle    = $cfg.subtitle
    badge       = $cfg.badge
    accentColor = $cfg.accentColor
    planet      = $cfg.planet
    totalRows   = $Rows.Count
    droppedRows = $Dropped
    dedupedRows = $Deduped
    lessonCount = @($SortedLessons).Count
    wordCount   = [int]$PackWordCount
    lessons     = @($SortedLessons)
  }

  Write-Host ("[{0}] {1}: {2} lessons, {3} valid words (dropped {4}, deduped {5})" -f $cfg.id, $cfg.file, @($SortedLessons).Count, $PackWordCount, $Dropped, $Deduped)
}

$TotalLessonCount = 0
foreach ($pk in $PacksOut) { $TotalLessonCount += $pk["lessonCount"] }

$Payload = [ordered]@{
  version     = "1.0.0"
  generatedAt = (Get-Date).ToString("o")
  stats       = [ordered]@{
    packCount   = @($PacksOut).Count
    lessonCount = [int]$TotalLessonCount
    wordCount   = [int]$TotalValid
    droppedRows = [int]$TotalDropped
  }
  packs       = @($PacksOut)
}

$Json = $Payload | ConvertTo-Json -Depth 10 -Compress
$JsonPretty = $Payload | ConvertTo-Json -Depth 10

$JsonPath = Join-Path $OutDir "toeic_vocab.json"
$JsPath = Join-Path $OutDir "toeic_vocab.js"

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($JsonPath, $JsonPretty, $Utf8NoBom)
[System.IO.File]::WriteAllText($JsPath, "window.TOEIC_VOCAB_DATA = $Json;`n", $Utf8NoBom)

Write-Host "Saved JSON: $JsonPath"
Write-Host "Saved JS bundle: $JsPath"
Write-Host "TOTAL: $($Payload.stats.packCount) packs, $($Payload.stats.lessonCount) lessons, $($Payload.stats.wordCount) words"
