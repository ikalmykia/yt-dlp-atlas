param([Parameter(Mandatory=$true,Position=0)][string]$InputSource)
$ErrorActionPreference='Stop'
$outDir=@@OUT@@
if($outDir.StartsWith('~/')){$outDir=Join-Path $HOME $outDir.Substring(2)}
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$tempDir=Join-Path ([IO.Path]::GetTempPath()) ('yt-auto-'+[guid]::NewGuid().ToString('N'))
$isUrl=$InputSource -match '^https?://'
$width=@@WIDTH@@; $height=@@HEIGHT@@; $fpsTarget=@@FPS@@
$targetRate=@@RATE@@; $maxRate=@@MAX@@; $audioRate=@@AB@@; $lufs=@@LUFS@@
$normalize=@@NORMALIZE@@
function Get-FpsValue([string]$Rate){
    if($Rate -match '^(\d+(?:\.\d+)?)/(\d+(?:\.\d+)?)$'){
        $num=[double]$Matches[1];$den=[double]$Matches[2]
        if($den -gt 0){return ($num/$den)}
    }
    $n=0.0
    if([double]::TryParse($Rate,[Globalization.NumberStyles]::Float,[Globalization.CultureInfo]::InvariantCulture,[ref]$n)){return $n}
    return 0.0
}
function Read-Probe([string]$Path,[string]$Stream,[string]$Fields){
    $json=& ffprobe -v error -select_streams $Stream -show_entries $Fields -of json $Path | Out-String
    if($LASTEXITCODE -ne 0){throw 'FFprobe failed'}
    return ($json | ConvertFrom-Json)
}
$finished=$false
$partial=$null
try{
    if($isUrl){
        New-Item -ItemType Directory -Path $tempDir | Out-Null
        $selector="bv[height=$height][vcodec^=avc1]+ba[acodec^=mp4a]/b[height=$height][vcodec^=avc1][acodec^=mp4a]/bv[height<=$height][vcodec^=avc1]+ba/b[height<=$height][vcodec^=avc1]/bv[height<=$height]+ba/b[height<=$height]/bv+ba/b"
        $ytArgs=@('--ignore-config','--no-playlist','--merge-output-format','mp4/mkv','--fixup','never','-N','@@FRAG@@','--windows-filenames','--trim-filenames','150','--no-overwrites','-f',$selector,'-o',(Join-Path $tempDir '%(title)s.%(ext)s'),'--print','after_move:filepath','--',$InputSource)
        $paths=@(& yt-dlp @ytArgs)
        if($LASTEXITCODE -ne 0 -or $paths.Count -ne 1){throw 'Expected one downloaded video. Use a single video URL.'}
        $sourcePath=$paths[0]
    }else{$sourcePath=(Resolve-Path -LiteralPath $InputSource).Path}
    if(-not (Test-Path -LiteralPath $sourcePath -PathType Leaf)){throw 'Input file not found'}
    $title=[IO.Path]::GetFileNameWithoutExtension($sourcePath) -replace '[<>:"/\\|?*]','_'
    $title=$title.Trim().TrimEnd('.')
    if($title.Length -gt 150){$title=$title.Substring(0,150)}
    if(-not $title){$title='video'}
    $outputPath=Join-Path $outDir "$title [AUTO].mp4"
    if(Test-Path -LiteralPath $outputPath){throw "Output already exists: $outputPath"}
    $vp=Read-Probe $sourcePath 'v:0' 'stream=codec_name,profile,level,width,height,pix_fmt,avg_frame_rate,r_frame_rate,sample_aspect_ratio,bit_rate'
    if(-not $vp.streams){throw 'No video stream found'}
    $v=$vp.streams[0]
    $fps=Get-FpsValue ([string]$v.avg_frame_rate)
    if($fps -le 0){$fps=Get-FpsValue ([string]$v.r_frame_rate)}
    $peakFps=Get-FpsValue ([string]$v.r_frame_rate)
    $bitrate=0L
    [void][long]::TryParse([string]$v.bit_rate,[ref]$bitrate)
    $canCopy=($v.codec_name -eq 'h264' -and $v.profile -in @('Main','Baseline','Constrained Baseline') -and [int]$v.level -gt 0 -and [int]$v.level -le 31 -and [int]$v.width -eq $width -and [int]$v.height -eq $height -and $v.pix_fmt -eq 'yuv420p' -and $fps -gt 0 -and $fps -le ($fpsTarget+0.01) -and $peakFps -gt 0 -and $peakFps -le ($fpsTarget+0.01) -and $v.sample_aspect_ratio -eq '1:1' -and $bitrate -gt 0 -and $bitrate -le ($maxRate*1000))
    $ap=Read-Probe $sourcePath 'a:0' 'stream=codec_name'
    $hasAudio=($null -ne $ap.streams -and @($ap.streams).Count -gt 0)
    $partial=Join-Path $outDir ('.yt-auto-'+[guid]::NewGuid().ToString('N')+'.mp4')
    $ff=@('-n','-i',$sourcePath,'-map','0:v:0','-sn','-dn')
    if($hasAudio){$ff+=@('-map','0:a:0')}
    if($canCopy){
        Write-Host 'AUTO: copying compatible video stream.'
        $ff+=@('-c:v','copy','-tag:v','avc1')
    }else{
        Write-Host 'AUTO: encoding compatible H.264 video.'
        $filter=('scale={0}:{1}:force_original_aspect_ratio=decrease,pad={0}:{1}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps={2}' -f $width,$height,$fpsTarget)
        $ff+=@('-vf',$filter,'-c:v','libx264','-profile:v','main','-level:v','3.1','-pix_fmt','yuv420p','-tag:v','avc1','-b:v',("$targetRate"+'k'),'-maxrate',("$maxRate"+'k'),'-bufsize',"$($maxRate*2)k",'-fps_mode','cfr')
    }
    if($hasAudio){
        if($normalize){$ff+=@('-af',('loudnorm=I={0}:LRA=11:TP=-1.5' -f $lufs))}
        $ff+=@('-c:a','aac','-profile:a','aac_low','-b:a',("$audioRate"+'k'),'-ac','2','-ar','48000')
    }
    $ff+=@('-map_metadata','-1','-map_chapters','-1','-movflags','+faststart',$partial)
    & ffmpeg @ff
    if($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $partial -PathType Leaf)){throw 'FFmpeg conversion failed'}
    [IO.File]::Move($partial,$outputPath)
    $finished=$true
    Write-Host "Saved: $outputPath"
}finally{
    if($partial -and (Test-Path -LiteralPath $partial)){Remove-Item -LiteralPath $partial -Force}
    if($isUrl -and (Test-Path -LiteralPath $tempDir)){
        if($finished){Remove-Item -LiteralPath $tempDir -Recurse -Force}else{Write-Warning "Source retained: $tempDir"}
    }
}
