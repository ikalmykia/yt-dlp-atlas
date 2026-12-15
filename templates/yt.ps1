$ErrorActionPreference='Stop'
$enabled=@@MODES@@
$rest=@($args)
$mode='video'
if($rest.Count -gt 0){
    $candidate=[string]$rest[0]
    if($candidate -ieq 'belgee'){$candidate='auto'}
    if($candidate -in @@ALL@@){$mode=$candidate.ToLowerInvariant();$rest=@($rest | Select-Object -Skip 1)}
}
if($mode -notin $enabled){throw "Profile not installed: $mode"}
if($mode -eq 'auto'){
    if($rest.Count -ne 1){throw 'Usage: yt auto "URL or local file"'}
    & (Join-Path $PSScriptRoot 'yt-auto.ps1') ([string]$rest[0])
    exit 0
}
$file=if($mode -eq 'video'){'yt-dlp.conf'}else{"yt-dlp-$mode.conf"}
& yt-dlp --ignore-config --config-locations (Join-Path $PSScriptRoot $file) @rest
exit $LASTEXITCODE
