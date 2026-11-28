const {ZX81,ZXCH}=require('../src/emu.js');const {FIG7}=require('../src/part1.js');const {PART2}=require('../src/part2.js');
const bytes=[];for(const[a,,b]of [...FIG7,...PART2])b.forEach((v,i)=>bytes.push([a+i,v]));
const z=new ZX81();z.load(bytes,574,i=>28+((i+1)%10));z.call(16570);z.initTimeline();
const code=c=>c>='0'&&c<='9'?28+(+c):38+c.charCodeAt(0)-65;
const run=()=>{let n=0;while(!z.done&&n<2e6){if(!z.advance())break;n++;}return n;};
const show=t=>{console.log('--',t,'steps',z.steps,'waiting',z.waiting,z.err||'');z.screenText().slice(2,15).forEach((r,i)=>console.log(String(i+2).padStart(2),r));};
run();show('board drawn, waiting');
const type=s=>{for(const c of s){z.press(code(c));const n=run();}};
type('W');show('after W');
type('2E');show('from 2E typed');
type('4E');show('to 4E: white pawn two squares?');
type('7E');type('5E');show('black e-pawn two squares');
type('1B');type('3C');show('white knight 1B to 3C');
type('2A');type('5A');show('illegal pawn 3 squares (should be rejected)');
// time travel: rewind 20% and branch
const f=z.tl.frontier;z.seek(Math.floor(f*0.5));console.log('rewound to',z.steps,'of',f);run();console.log('waiting at',z.steps);
module.exports={z};
