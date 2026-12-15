$ErrorActionPreference='Stop'
if(-not (Get-Command winget -ErrorAction SilentlyContinue)){throw 'WinGet not found'}
foreach($id in @('yt-dlp.yt-dlp','Gyan.FFmpeg','DenoLand.Deno')){
    & winget upgrade --source winget --id $id --exact
    if($LASTEXITCODE -ne 0){Write-Warning "Check WinGet result for $id (may already be up to date or not managed by WinGet)."}
}
Write-Host 'For manually installed binaries use official update instructions.'
