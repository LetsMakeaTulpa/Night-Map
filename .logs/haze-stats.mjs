import fs from 'node:fs';
import zlib from 'node:zlib';
function decodePng(buf){let off=8,width=0,height=0,bd=0,ct=0;const idat=[];
while(off<buf.length){const len=buf.readUInt32BE(off);const type=buf.toString('ascii',off+4,off+8);const data=buf.subarray(off+8,off+8+len);
if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);bd=data[8];ct=data[9];}else if(type==='IDAT')idat.push(data);else if(type==='IEND')break;off+=12+len;}
if(bd!==8)throw new Error('bd');const ch=ct===6?4:ct===2?3:1;const raw=zlib.inflateSync(Buffer.concat(idat));const stride=width*ch;const out=Buffer.alloc(height*stride);let pos=0;
for(let y=0;y<height;y++){const f=raw[pos++];const line=raw.subarray(pos,pos+stride);pos+=stride;const cur=out.subarray(y*stride,(y+1)*stride);const prev=y>0?out.subarray((y-1)*stride,y*stride):null;
for(let x=0;x<stride;x++){const a=x>=ch?cur[x-ch]:0;const b=prev?prev[x]:0;const c=prev&&x>=ch?prev[x-ch]:0;let v=line[x];
if(f===1)v+=a;else if(f===2)v+=b;else if(f===3)v+=(a+b)>>1;else if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}cur[x]=v&0xff;}}
return{width,height,ch,data:out};}
const lum=(r,g,b)=>0.2126*r+0.7152*g+0.0722*b;
const [fa,fb]=process.argv.slice(2).map(f=>decodePng(fs.readFileSync(f)));
let n=0,sumA=0,sumB=0,changed=0,darker=0,brighter=0,big=0;
for(let y=0;y<fa.height;y++)for(let x=0;x<fa.width;x++){const i=(y*fa.width+x)*fa.ch;
const la=lum(fa.data[i],fa.data[i+1],fa.data[i+2]);const lb=lum(fb.data[i],fb.data[i+1],fb.data[i+2]);
sumA+=la;sumB+=lb;n++;const d=Math.max(Math.abs(fa.data[i]-fb.data[i]),Math.abs(fa.data[i+1]-fb.data[i+1]),Math.abs(fa.data[i+2]-fb.data[i+2]));
if(d>2){changed++;if(la<lb)darker++;else brighter++;}if(d>24)big++;}
console.log(JSON.stringify({meanLumA:+(sumA/n).toFixed(2),meanLumB:+(sumB/n).toFixed(2),changedPct:+(changed/n*100).toFixed(2),ofChangedDarker:+(darker/changed*100).toFixed(1),strongDiffPct:+(big/n*100).toFixed(2)}));
