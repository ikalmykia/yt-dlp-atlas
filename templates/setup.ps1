param([switch]$SkipInstall)
$ErrorActionPreference='Stop'
$tools=@@TOOLS@@
$outDir=@@OUT@@
function Expand-Home([string]$p){if($p.StartsWith('~/')){return (Join-Path $HOME $p.Substring(2))};return $p}
$tools=Expand-Home $tools
$outDir=Expand-Home $outDir
function Refresh-Path{
    $env:Path=(@($env:Path,[Environment]::GetEnvironmentVariable('Path','Machine'),[Environment]::GetEnvironmentVariable('Path','User')) -join ';')
}
function Install-Component([string]$command,[string]$id){
    if(-not (Get-Command $command -ErrorAction SilentlyContinue)){
        & winget install --source winget --id $id --exact
        if($LASTEXITCODE -ne 0){throw "WinGet failed: $id ($LASTEXITCODE)"}
        Refresh-Path
    }
}
if(-not $SkipInstall){
    if(-not (Get-Command winget -ErrorAction SilentlyContinue)){throw 'Install WinGet or install dependencies manually and use -SkipInstall.'}
    Install-Component 'yt-dlp' 'yt-dlp.yt-dlp'
    Install-Component 'ffmpeg' 'Gyan.FFmpeg'
    Install-Component 'deno' 'DenoLand.Deno'
}
Refresh-Path
foreach($command in @('yt-dlp','ffmpeg','ffprobe','deno')){
    if(-not (Get-Command $command -ErrorAction SilentlyContinue)){throw "Missing $command. Reopen PowerShell and retry."}
}
New-Item -ItemType Directory -Force -Path $tools,$outDir | Out-Null
$backup=Join-Path $tools ('backup-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'-'+[guid]::NewGuid().ToString('N').Substring(0,6))
$files=@@FILES@@
foreach($name in $files){
    if(-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $name) -PathType Leaf)){throw "Incomplete package: $name"}
}
foreach($name in $files){
    $source=Join-Path $PSScriptRoot $name
    $dest=Join-Path $tools $name
    if([IO.Path]::GetFullPath($source) -eq [IO.Path]::GetFullPath($dest)){continue}
    if(Test-Path -LiteralPath $dest){
        New-Item -ItemType Directory -Force -Path $backup | Out-Null
        Copy-Item -LiteralPath $dest -Destination (Join-Path $backup $name)
    }
    Copy-Item -LiteralPath $source -Destination $dest -Force
}
$parts=@([Environment]::GetEnvironmentVariable('Path','User') -split ';' | Where-Object {$_})
if($tools -notin $parts){[Environment]::SetEnvironmentVariable('Path',((@($tools)+$parts) -join ';'),'User')}
$env:Path="$tools;$env:Path"
& yt-dlp --version
if($LASTEXITCODE -ne 0){throw 'yt-dlp version check failed'}
& ffmpeg -version | Select-Object -First 1
if($LASTEXITCODE -ne 0){throw 'FFmpeg version check failed'}
& ffprobe -version | Select-Object -First 1
if($LASTEXITCODE -ne 0){throw 'FFprobe version check failed'}
& deno --version
if($LASTEXITCODE -ne 0){throw 'Deno version check failed'}
Write-Host "Installed profiles in: $tools"
Write-Host "Downloads: $outDir"
if(Test-Path -LiteralPath $backup){Write-Host "Backup: $backup"}
Write-Host 'Open a new terminal. Try: yt --version'
