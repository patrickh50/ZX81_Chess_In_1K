const {PART3,FIX3,DISPLAY3}=require('../src/part3.js');const {disasm}=require('../src/emu.js');
const mem=new Uint8Array(65536);const has=new Set();let bad=0;
for(const[a,n,b]of PART3){b.forEach((v,i)=>{if(has.has(a+i)){console.log('overlap',a+i);bad++;}has.add(a+i);mem[a+i]=v;});}
for(let x=16514;x<=17186;x++)if(!has.has(x)){console.log('gap',x);bad++;}
for(const[a,v]of FIX3)if(mem[a]!==v){console.log('FIX mismatch',a,mem[a],v);bad++;}
const starts=new Set(),targets=[];
for(const[a,n,b,k]of PART3){if(k)continue;let p=a;while(p<a+b.length){starts.add(p);const d=disasm(q=>mem[q],p,{});const op=mem[p];
  if([0x18,0x20,0x28,0x30,0x38,0x10].includes(op)){const o=mem[p+1];targets.push([p,(p+2+(o<128?o:o-256))&0xFFFF]);}
  if([0xCD,0xC4,0xCC,0xC3].includes(op))targets.push([p,mem[p+1]|mem[p+2]<<8]);p+=d.len;}
  const next=PART3.find(s=>s[0]===p);if(p!==a+b.length){console.log('section',n,'decodes past its end to',p,'vs',a+b.length);bad++;}}
// fallthrough sections are fine (no RET at end) as long as boundaries are instruction starts
for(const[p,t]of targets){if(t<0x4000)continue;if(!starts.has(t)){console.log('BAD TARGET',p,'->',t);bad++;}}
console.log('bytes',has.size,'instructions',starts.size,'targets',targets.length,'ROM calls',[...new Set(targets.filter(t=>t[1]<0x4000).map(t=>t[1]))],'problems',bad);
console.log('display bytes',DISPLAY3.length);
