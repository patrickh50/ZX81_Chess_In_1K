const {ZX81}=require('../src/emu.js');const {FIG7}=require('../src/part1.js');const {PART2}=require('../src/part2.js');
const bytes=[];for(const[a,,b]of [...FIG7,...PART2])b.forEach((v,i)=>bytes.push([a+i,v]));
const z=new ZX81();z.load(bytes,574,i=>28+((i+1)%10));z.call(16570);z.initTimeline();
const code=c=>c>='0'&&c<='9'?28+(+c):38+c.charCodeAt(0)-65;
// type everything AHEAD, before the board is even drawn: the demo game for the slide-through quirk
for(const c of 'W2A4A7B5B4A5B7H6H1A8A')z.press(code(c));
while(!z.done){if(!z.advance())break;}
console.log('steps',z.steps,'inputs used',z.inPtr,'/',z.inputs.length);
console.log(z.screenText().slice(4,12).map(r=>r.slice(2,10)).join('\n'));
