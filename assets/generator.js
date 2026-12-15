"use strict";
(function(root){
const ids=["video","h264","4k","1080","720","audio","mp3","auto","playlist","subs","stable","formats"];
function defaults(personal=false){return {version:1,folder:personal?"D:/youtube":"~/Videos/yt-dlp",tools:personal?"C:/Tools":"~/AppData/Local/YT-DLP-Atlas",profiles:["video","h264","audio","mp3"],fragments:8,trim:180,playlist:personal,metadata:false,thumbnail:false,strict:!personal,stableRetries:"20",ipv4:false,chunk:false,filename:"title",audioFormat:"wav",auto:{resolution:"1280x720",fps:30,rate:3000,max:3500,audio:192,normalize:true,lufs:-16},overrides:{}}}
function path(v){if(typeof v!=="string"||v.length>220)throw Error("Invalid folder path");let p=v.trim().replace(/\\/g,"/");if(/[‘’“”]/.test(p))throw Error("Smart quotes are not supported in paths");if(!/^(?:[A-Za-z]:\/|~\/)[^<>:"|?*%$;\x00-\x1f]*$/.test(p)||/[. ]$/.test(p)||p.split("/").some(x=>x===".."||x==="."))throw Error("Use an absolute Windows path or ~/folder; no environment variables.");return p}
const int=(x,min,max)=>{if(!Number.isInteger(x)||x<min||x>max)throw Error("Invalid numeric setting");return x};
const pick=(x,values)=>{if(!values.includes(x))throw Error("Invalid option");return x};
const bool=x=>{if(typeof x!=="boolean")throw Error("Invalid boolean");return x};
function validate(s){if(!s||s.version!==1)throw Error("Unsupported settings version");const a=s.auto||{},profiles=s.profiles;if(!Array.isArray(profiles)||!profiles.length||profiles.some(x=>!ids.includes(x)))throw Error("Select at least one valid profile");const o={version:1,folder:path(s.folder),tools:path(s.tools),profiles:[...new Set(["video",...profiles])],fragments:int(s.fragments,1,16),trim:int(s.trim,80,200),playlist:bool(s.playlist),metadata:bool(s.metadata),thumbnail:bool(s.thumbnail),strict:bool(s.strict),stableRetries:pick(s.stableRetries,["10","20","50","infinite"]),ipv4:bool(s.ipv4),chunk:bool(s.chunk),filename:pick(s.filename,["title","id","author"]),audioFormat:pick(s.audioFormat,["wav","flac","m4a"]),auto:{resolution:pick(a.resolution,["1280x720","854x480"]),fps:pick(a.fps,[25,30]),rate:int(a.rate,500,5000),max:int(a.max,500,6000),audio:pick(a.audio,[128,192,256]),normalize:bool(a.normalize),lufs:int(a.lufs,-24,-10)},overrides:{}};
if(o.auto.max<o.auto.rate)throw Error("Maximum bitrate must be >= target");
for(const [id,v] of Object.entries(s.overrides||{})){if(!ids.includes(id)||!v||typeof v!=="object")continue;const x={};if(v.height!==undefined)x.height=pick(v.height,["best","2160","1440","1080","720","480"]);if(v.container!==undefined)x.container=pick(v.container,["auto","mp4","mkv"]);if(v.audioFormat!==undefined)x.audioFormat=pick(v.audioFormat,["wav","flac","m4a"]);o.overrides[id]=x}return o}
function preset(p){const s=defaults(p.personal);s.profiles=p.profiles.slice();return validate(s)}
function confName(id){return id==="video"?"yt-dlp.conf":"yt-dlp-"+id+".conf"}
function config(input,id){const s=validate(input);if(!ids.includes(id)||id==="auto")throw Error("Unsupported profile");const o=s.overrides[id]||{},q=x=>'"'+x+'"',a=["# coding: utf-8","--ignore-config","--windows-filenames","--no-overwrites","-P "+q(s.folder),"-N "+s.fragments,"--trim-filenames "+(id==="audio"?Math.min(160,s.trim):s.trim)];
let suffix=id==="h264"||id==="stable"?" [H264]":id==="audio"?" [Audio]":id==="mp3"?" [MP3]":"";let name=s.filename==="id"?"%(title)s [%(id)s]":s.filename==="author"?"%(uploader)s/%(title)s":"%(title)s";
if(id==="playlist"){a.push("--yes-playlist");name="%(playlist_title)s/%(playlist_index)03d - %(title)s"}else if(!s.playlist||id==="formats"||id==="subs")a.push("--no-playlist");
a.push("-o "+q(name+suffix+".%(ext)s"));
if(id==="audio"||id==="mp3"){a.push("-f ba/b","-x","--audio-format "+(id==="mp3"?"mp3":o.audioFormat||s.audioFormat));if(id==="mp3")a.push("--audio-quality 320K");else a.push("--fixup never","--no-continue")}
else if(id==="formats")a.push("-F");
else if(id==="subs")a.push("--skip-download","--write-subs","--write-auto-subs","--sub-langs "+q("ru,en"),"--sub-format "+q("srt/vtt/best"));
else {let height=o.height||({"4k":"2160","1080":"1080","720":"720"}[id]||"best"),h=height==="best"?"":"[height<="+height+"]";if(id==="h264"||id==="stable"){let f="bv"+h+"[vcodec^=avc1]+ba[acodec^=mp4a]/b"+h+"[vcodec^=avc1][acodec^=mp4a]";if(!s.strict)f="bv*"+h+"[vcodec^=avc1]+ba[acodec^=mp4a]/b"+h+"[ext=mp4]";a.push("-f "+q(f),"--merge-output-format mp4");if(s.strict)a.push("--remux-video mp4")}
else {a.push("-f "+q("bv*"+h+"+ba/b"+h));const container=o.container||"auto";if(container!=="auto")a.push("--merge-output-format "+container,"--remux-video "+container)}
if(s.metadata)a.push("--embed-metadata");if(s.thumbnail)a.push("--embed-thumbnail")}
if(id==="stable"){a.push("--socket-timeout 60","--retries "+s.stableRetries,"--fragment-retries "+s.stableRetries,'--retry-sleep "http:exp=1:20"','--retry-sleep "fragment:exp=1:20"');if(s.chunk)a.push("--http-chunk-size 10M");if(s.ipv4)a.push("-4")}
return a.join("\r\n")+"\r\n"}
const ps=v=>"'"+String(v).replace(/'/g,"''")+"'", psArray=a=>"@("+a.map(ps).join(",")+")";
function fill(template,vars){return template.replace(/@@([A-Z]+)@@/g,(_,k)=>{if(!(k in vars))throw Error("Unknown placeholder "+k);return vars[k]})}
function bundle(input,templates){const s=validate(input),out={};for(const id of s.profiles)if(id!=="auto")out[confName(id)]=config(s,id);
out["yt.ps1"]=fill(templates.dispatch,{MODES:psArray(s.profiles),ALL:psArray(ids)});
out["yt.bat"]='@echo off\r\nsetlocal\r\npowershell.exe -NoProfile -File "%~dp0yt.ps1" %*\r\nexit /b %errorlevel%\r\n';
if(s.profiles.includes("auto")){const [w,h]=s.auto.resolution.split("x");out["yt-auto.ps1"]=fill(templates.auto,{OUT:ps(s.folder),WIDTH:w,HEIGHT:h,FPS:s.auto.fps,RATE:s.auto.rate,MAX:s.auto.max,AB:s.auto.audio,LUFS:s.auto.lufs,NORMALIZE:s.auto.normalize?"$true":"$false",FRAG:s.fragments})}
out["update.ps1"]=templates.update;const names=Object.keys(out);out["setup.ps1"]=fill(templates.setup,{OUT:ps(s.folder),TOOLS:ps(s.tools),FILES:psArray(names)});out["settings.json"]=JSON.stringify(s,null,2);out["README.txt"]="YT-DLP Atlas / Windows\nReview scripts, extract all files, open PowerShell in this folder, run .\\setup.ps1. For manually installed components: .\\setup.ps1 -SkipInstall. Do not change execution policy globally. Open a new terminal. Commands: "+s.profiles.map(p=>"yt "+(p==="video"?"":p+" ")+'"URL"').join("\n")+"\nOnly download content you have permission to save. No cookies or credentials included. MP4 remux does not guarantee codec compatibility. AUTO compatibility varies by vehicle.\n";
for(const name of Object.keys(out))if(name.endsWith(".ps1"))out[name]="\uFEFF"+out[name];
return out}
function importConf(raw,current){const s=validate(current);let skipped=0;for(let line of String(raw).split(/\r?\n/)){line=line.trim();if(!line||line.startsWith("#"))continue;let m;
if((m=line.match(/^-N\s+(\d+)$/)))s.fragments=int(Number(m[1]),1,16);
else if((m=line.match(/^--trim-filenames\s+(\d+)$/)))s.trim=int(Number(m[1]),80,200);
else if((m=line.match(/^(?:-P|--paths)\s+"([^"]+)"$/)))s.folder=path(m[1]);
else if((m=line.match(/^-o\s+"((?:[A-Za-z]:[\\/]|~[\\/]).*?)[\\/]+%\([^)]+\).+?"$/)))s.folder=path(m[1]);
else if(line==="--embed-metadata")s.metadata=true;
else if(line==="--embed-thumbnail")s.thumbnail=true;
else if(line==="--no-playlist")s.playlist=false;
else if(line==="--yes-playlist")s.playlist=true;
else if((m=line.match(/^--audio-format\s+(wav|flac|m4a)$/)))s.audioFormat=m[1];
else if((m=line.match(/^--(?:fragment-)?retries\s+(10|20|50|infinite)$/)))s.stableRetries=m[1];
else if(line==="-4")s.ipv4=true;
else if(line==="--http-chunk-size 10M")s.chunk=true;
else skipped++;
}return {settings:validate(s),skipped}}
function command(id,url){if(!ids.includes(id))throw Error("Invalid profile");const target=url.trim()||"URL";if(/[‘’“”]/.test(target))throw Error("Smart quotes are not supported");if(target!=="URL"&&!/^https?:\/\/[^\s"'\x00-\x1f]+$/i.test(target)&&!(id==="auto"&&/^[A-Za-z]:[\\/][^"\x00-\x1f?*<>|]+$/.test(target)))throw Error("Enter an HTTP(S) URL or local AUTO file");return "yt"+(id==="video"?"":" "+id)+" "+ps(target)}
const api={ids,defaults,validate,preset,confName,config,bundle,importConf,command};if(typeof module!=="undefined")module.exports=api;else root.YTAtlas=api;
})(globalThis);
