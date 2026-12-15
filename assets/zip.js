"use strict";
(function(root){
const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc(b){let c=0xffffffff;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){const enc=new TextEncoder(),chunks=[],central=[];let offset=0,cdSize=0;const header=(n)=>{const a=new Uint8Array(n),d=new DataView(a.buffer);return [a,(p,v)=>d.setUint16(p,v,true),(p,v)=>d.setUint32(p,v,true)]};
for(const [name,text] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(text),c=crc(b);const [l,l16,l32]=header(30);l32(0,0x04034b50);l16(4,20);l16(6,0x800);l16(12,33);l32(14,c);l32(18,b.length);l32(22,b.length);l16(26,n.length);chunks.push(l,n,b);
const [h,h16,h32]=header(46);h32(0,0x02014b50);h16(4,20);h16(6,20);h16(8,0x800);h16(14,33);h32(16,c);h32(20,b.length);h32(24,b.length);h16(28,n.length);h32(42,offset);central.push(h,n);offset+=l.length+n.length+b.length;cdSize+=h.length+n.length}
const [e,e16,e32]=header(22);e32(0,0x06054b50);e16(8,Object.keys(files).length);e16(10,Object.keys(files).length);e32(12,cdSize);e32(16,offset);const out=new Uint8Array(offset+cdSize+22);let p=0;for(const chunk of [...chunks,...central,e]){out.set(chunk,p);p+=chunk.length}return out}
if(typeof module!=="undefined")module.exports={zip,crc};else root.AtlasZip={zip,crc};
})(globalThis);
