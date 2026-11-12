# One-time rename of existing renders to "<code>_<slug>" names. Run from the folder holding the videos:
#   powershell -ExecutionPolicy Bypass -File rename-videos.ps1 [-Folder .\videos] [-WhatIf]
param([string]$Folder = ".", [switch]$WhatIf)
$map = @{
  "f-why"    = "F1.1.1_why-machines-need-controllers"
  "f-inside" = "F1.1.2_inside-the-plc"
  "f-scan"   = "F1.1.3_inputs-outputs-and-the-scan"
}
foreach ($old in $map.Keys) {
  foreach ($suffix in @("", ".portrait")) {
    foreach ($ext in @("mp4", "srt", "vtt")) {
      $src = Join-Path $Folder "$old$suffix.$ext"
      if (Test-Path $src) {
        $new = "$($map[$old])$suffix.$ext"
        Rename-Item -LiteralPath $src -NewName $new -WhatIf:$WhatIf
        Write-Host "$old$suffix.$ext -> $new"
      }
    }
  }
}
Get-ChildItem $Folder -File | Where-Object { $_.BaseName -notmatch '^F\d+\.\d+\.\d+_' } |
  ForEach-Object { Write-Host "NOT RENAMED (unknown name): $($_.Name)" }
