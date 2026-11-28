const {PART2,DUMPS,LABELS2}=require('../src/part2.js');const {FIG7,LABELS}=require('../src/part1.js');const {disasm}=require('../src/emu.js');
const mem=new Uint8Array(65536);const owner=new Map();
for(const[a,n,b]of FIG7)b.forEach((v,i)=>{mem[a+i]=v;owner.set(a+i,'p1');});
let bad=0;
// listing vs dumps
const lst=new Map();for(const[a,n,b]of PART2)b.forEach((v,i)=>{if(lst.has(a+i)){console.log('overlap',a+i);bad++;}lst.set(a+i,v);});
for(const[k,d]of Object.entries(DUMPS)){const s=d[0];d.slice(1).forEach((v,i)=>{const a=s+i;if(lst.get(a)!==v){console.log('MISMATCH',k,a,'listing',lst.get(a),'dump',v);bad++;}});console.log(k,s,'..',s+d.length-2);}
// ranges from the article
const R=[[16681,16779],[16801,16859],[16860,16916],[16917,17087]];
for(const[a,b]of R)for(let x=a;x<=b;x++)if(!lst.has(x)){console.log('missing',x);bad++;}
for(const[a,v]of lst)mem[a]=v;
// disassemble code sections, collect boundaries and targets
const L={...LABELS,...LABELS2};const starts=new Set(),targets=[];
const sections=[...FIG7.map(s=>s[0]===16665?[s[0],s[1],s[2].slice(0,16)]:s),...PART2];
for(const[a,n,b,k]of sections){if(k)continue;let p=a;while(p<a+b.length){starts.add(p);const d=disasm(q=>mem[q],p,{});
  const op=mem[p];if([0x18,0x20,0x28,0x30,0x38,0x10].includes(op)){const o=mem[p+1];targets.push([p,(p+2+(o<128?o:o-256))&0xFFFF]);}
  if(op===0xCD||op===0xC4||op===0xCC){targets.push([p,mem[p+1]|mem[p+2]<<8,'call']);}
  p+=d.len;}
  if(p!==a+b.length){console.log('section',n,'ends at',p,'expected',a+b.length);bad++;}}
for(const[p,t,k]of targets){if(t<0x4000)continue;if(!starts.has(t)){console.log('BAD TARGET from',p,'->',t);bad++;}}
console.log('instructions',starts.size,'branch/call targets',targets.length,'problems',bad);
console.log('ROM calls:',[...new Set(targets.filter(t=>t[1]<0x4000).map(t=>t[1]))]);
