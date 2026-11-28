// ---- Z80 CPU core + ZX81 1K machine with high-level ROM stand-ins ----
// Original code. ROM routines are emulated in JS (no Sinclair ROM image is used).
const FS=0x80,FZ=0x40,FH=0x10,FP=0x04,FN=0x02,FC=0x01;
const SZ=new Uint8Array(256),SZP=new Uint8Array(256);
for(let i=0;i<256;i++){SZ[i]=(i&0x80)|(i?0:FZ);let p=i,b=0;while(p){b^=p&1;p>>=1;}SZP[i]=SZ[i]|(b?0:FP);}

class Z80{
  constructor(mem){this.m=mem;this.reset();}
  reset(){Object.assign(this,{a:0,f:0,b:0,c:0,d:0,e:0,h:0,l:0,a_:0,f_:0,b_:0,c_:0,d_:0,e_:0,h_:0,l_:0,ix:0,iy:0,sp:0xFFFF,pc:0,i:0,r:0,iff1:0,iff2:0,im:0,halted:false});}
  rd(a){return this.m.read(a&0xFFFF);} wr(a,v){this.m.write(a&0xFFFF,v&0xFF);}
  rw(a){return this.rd(a)|(this.rd(a+1)<<8);} ww(a,v){this.wr(a,v);this.wr(a+1,v>>8);}
  fb(){const v=this.rd(this.pc);this.pc=(this.pc+1)&0xFFFF;return v;}
  fw(){const v=this.rw(this.pc);this.pc=(this.pc+2)&0xFFFF;return v;}
  fd(){const v=this.fb();return v<128?v:v-256;}
  push(v){this.sp=(this.sp-2)&0xFFFF;this.ww(this.sp,v);}
  pop(){const v=this.rw(this.sp);this.sp=(this.sp+2)&0xFFFF;return v;}
  get bc(){return(this.b<<8)|this.c} set bc(v){this.b=(v>>8)&255;this.c=v&255}
  get de(){return(this.d<<8)|this.e} set de(v){this.d=(v>>8)&255;this.e=v&255}
  get hl(){return(this.h<<8)|this.l} set hl(v){this.h=(v>>8)&255;this.l=v&255}
  get af(){return(this.a<<8)|this.f} set af(v){this.a=(v>>8)&255;this.f=v&255}
  // index-aware HL (prefix: 0 none, 1 IX, 2 IY)
  gHL(){return this.px===1?this.ix:this.px===2?this.iy:this.hl}
  sHL(v){v&=0xFFFF;if(this.px===1)this.ix=v;else if(this.px===2)this.iy=v;else this.hl=v;}
  ea(){ if(this.px){ if(this.dsp===null)this.dsp=this.fd(); return(this.gHL()+this.dsp)&0xFFFF;} return this.hl; }
  // r[] : 0B 1C 2D 3E 4H 5L 6(HL) 7A ; plain=true forces real H/L
  gR(i,plain){switch(i){case 0:return this.b;case 1:return this.c;case 2:return this.d;case 3:return this.e;
    case 4:return(!plain&&this.px)?(this.gHL()>>8):this.h;case 5:return(!plain&&this.px)?(this.gHL()&255):this.l;
    case 6:return this.rd(this.ea());case 7:return this.a;}}
  sR(i,v,plain){v&=255;switch(i){case 0:this.b=v;break;case 1:this.c=v;break;case 2:this.d=v;break;case 3:this.e=v;break;
    case 4:if(!plain&&this.px)this.sHL((this.gHL()&255)|(v<<8));else this.h=v;break;
    case 5:if(!plain&&this.px)this.sHL((this.gHL()&0xFF00)|v);else this.l=v;break;
    case 6:this.wr(this.ea(),v);break;case 7:this.a=v;break;}}
  gRP(p){return p===0?this.bc:p===1?this.de:p===2?this.gHL():this.sp}
  sRP(p,v){v&=0xFFFF;if(p===0)this.bc=v;else if(p===1)this.de=v;else if(p===2)this.sHL(v);else this.sp=v;}
  gRP2(p){return p===3?this.af:this.gRP(p)} sRP2(p,v){if(p===3)this.af=v;else this.sRP(p,v);}
  cc(y){const f=this.f;switch(y){case 0:return!(f&FZ);case 1:return!!(f&FZ);case 2:return!(f&FC);case 3:return!!(f&FC);
    case 4:return!(f&FP);case 5:return!!(f&FP);case 6:return!(f&FS);case 7:return!!(f&FS);}}
  // ALU
  add8(v,cy){const a=this.a,r=a+v+cy;this.f=SZ[r&255]|(r>255?FC:0)|((a^v^r)&FH)|(((a^~v)&(a^r)&0x80)?FP:0);this.a=r&255;}
  sub8(v,cy,store=true){const a=this.a,r=a-v-cy;this.f=SZ[r&255]|(r<0?FC:0)|((a^v^r)&FH)|(((a^v)&(a^r)&0x80)?FP:0)|FN;if(store)this.a=r&255;}
  alu(y,v){switch(y){case 0:this.add8(v,0);break;case 1:this.add8(v,this.f&FC);break;case 2:this.sub8(v,0);break;
    case 3:this.sub8(v,this.f&FC);break;case 4:this.a&=v;this.f=SZP[this.a]|FH;break;case 5:this.a^=v;this.f=SZP[this.a];break;
    case 6:this.a|=v;this.f=SZP[this.a];break;case 7:this.sub8(v,0,false);break;}}
  inc8(v){const r=(v+1)&255;this.f=(this.f&FC)|SZ[r]|((v&15)===15?FH:0)|(v===0x7F?FP:0);return r;}
  dec8(v){const r=(v-1)&255;this.f=(this.f&FC)|SZ[r]|((v&15)===0?FH:0)|(v===0x80?FP:0)|FN;return r;}
  add16(a,b){const r=a+b;this.f=(this.f&(FS|FZ|FP))|(r>0xFFFF?FC:0)|(((a^b^r)>>8)&FH);return r&0xFFFF;}
  rot(y,v){let c,r;switch(y){case 0:c=v>>7;r=(v<<1)|c;break;case 1:c=v&1;r=(v>>1)|(c<<7);break;
    case 2:c=v>>7;r=(v<<1)|(this.f&FC);break;case 3:c=v&1;r=(v>>1)|((this.f&FC)<<7);break;
    case 4:c=v>>7;r=v<<1;break;case 5:c=v&1;r=(v>>1)|(v&0x80);break;case 6:c=v>>7;r=(v<<1)|1;break;case 7:c=v&1;r=v>>1;break;}
    r&=255;this.f=SZP[r]|c;return r;}
  step(){
    if(this.halted){this.r=(this.r&0x80)|((this.r+1)&0x7F);return;}
    this.px=0;this.dsp=null;let op=this.fb();
    while(op===0xDD||op===0xFD){this.px=op===0xDD?1:2;op=this.fb();}
    this.r=(this.r&0x80)|((this.r+1)&0x7F);
    if(op===0xCB)return this.execCB();
    if(op===0xED){this.px=0;return this.execED(this.fb());}
    const x=op>>6,y=(op>>3)&7,z=op&7,p=y>>1,q=y&1;
    if(x===0){
      switch(z){
      case 0:if(y===0)return;if(y===1){[this.a,this.a_]=[this.a_,this.a];[this.f,this.f_]=[this.f_,this.f];return;}
        {const d=this.fd();if(y===2){this.b=(this.b-1)&255;if(this.b)this.pc=(this.pc+d)&0xFFFF;}
        else if(y===3||this.cc(y-4))this.pc=(this.pc+d)&0xFFFF;}return;
      case 1:if(!q)this.sRP(p,this.fw());else this.sHL(this.add16(this.gHL(),this.gRP(p)));return;
      case 2:if(!q){if(p===0)this.wr(this.bc,this.a);else if(p===1)this.wr(this.de,this.a);else if(p===2)this.ww(this.fw(),this.gHL());else this.wr(this.fw(),this.a);}
        else{if(p===0)this.a=this.rd(this.bc);else if(p===1)this.a=this.rd(this.de);else if(p===2)this.sHL(this.rw(this.fw()));else this.a=this.rd(this.fw());}return;
      case 3:this.sRP(p,this.gRP(p)+(q?-1:1));return;
      case 4:if(y===6){const a=this.ea();this.wr(a,this.inc8(this.rd(a)));}else this.sR(y,this.inc8(this.gR(y)));return;
      case 5:if(y===6){const a=this.ea();this.wr(a,this.dec8(this.rd(a)));}else this.sR(y,this.dec8(this.gR(y)));return;
      case 6:if(y===6){const a=this.ea();this.wr(a,this.fb());}else this.sR(y,this.fb());return;
      case 7:{const a=this.a,f=this.f;switch(y){
        case 0:this.a=((a<<1)|(a>>7))&255;this.f=(f&(FS|FZ|FP))|(a>>7);break;
        case 1:this.a=((a>>1)|(a<<7))&255;this.f=(f&(FS|FZ|FP))|(a&1);break;
        case 2:this.a=((a<<1)|(f&FC))&255;this.f=(f&(FS|FZ|FP))|(a>>7);break;
        case 3:this.a=((a>>1)|((f&FC)<<7))&255;this.f=(f&(FS|FZ|FP))|(a&1);break;
        case 4:{let d=0,c=f&FC;if((f&FH)||(a&15)>9)d=6;if(c||a>0x99){d|=0x60;c=FC;}
          const r=(f&FN)?(a-d)&255:(a+d)&255;this.f=SZP[r]|c|(f&FN)|((a^r)&FH);this.a=r;break;}
        case 5:this.a=a^255;this.f=f|FH|FN;break;case 6:this.f=(f&(FS|FZ|FP))|FC;break;
        case 7:this.f=((f&(FS|FZ|FP))|((f&FC)?FH:0))|((f&FC)^FC);break;}return;}
      }
    }
    if(x===1){if(z===6&&y===6){this.halted=true;return;}
      if(y===6||z===6){this.sR(y,this.gR(z,true),true);}else this.sR(y,this.gR(z));return;}
    if(x===2){this.alu(y,this.gR(z));return;}
    switch(z){
    case 0:if(this.cc(y))this.pc=this.pop();return;
    case 1:if(!q){this.sRP2(p,this.pop());return;}
      if(p===0)this.pc=this.pop();else if(p===1){for(const k of['b','c','d','e','h','l']){const t=this[k];this[k]=this[k+'_'];this[k+'_']=t;}}
      else if(p===2)this.pc=this.gHL();else this.sp=this.gHL();return;
    case 2:{const n=this.fw();if(this.cc(y))this.pc=n;return;}
    case 3:switch(y){case 0:this.pc=this.fw();return;case 2:this.fb();return;case 3:this.fb();this.a=0xFF;return;
      case 4:{const t=this.rw(this.sp);this.ww(this.sp,this.gHL());this.sHL(t);return;}
      case 5:{const t=this.de;this.de=this.hl;this.hl=t;return;}case 6:this.iff1=this.iff2=0;return;case 7:this.iff1=this.iff2=1;return;}return;
    case 4:{const n=this.fw();if(this.cc(y)){this.push(this.pc);this.pc=n;}return;}
    case 5:if(!q){this.push(this.gRP2(p));return;}{const n=this.fw();this.push(this.pc);this.pc=n;}return;
    case 6:this.alu(y,this.fb());return;
    case 7:this.push(this.pc);this.pc=y*8;return;}
  }
  execCB(){let a,op;if(this.px){this.dsp=this.fd();op=this.fb();a=this.ea();}else{op=this.fb();}
    const x=op>>6,y=(op>>3)&7,z=op&7;const v=this.px?this.rd(a):this.gR(z,true);
    if(x===1){this.f=(this.f&FC)|FH|(SZP[v&(1<<y)]&(FS|FZ|FP));return;}
    const r=x===0?this.rot(y,v):x===2?v&~(1<<y):v|(1<<y);
    if(this.px){this.wr(a,r);if(z!==6)this.sR(z,r,true);}else this.sR(z,r,true);}
  execED(op){const x=op>>6,y=(op>>3)&7,z=op&7,p=y>>1,q=y&1;
    if(x===1){switch(z){
      case 0:{const v=0xFF;if(y!==6)this.sR(y,v,true);this.f=(this.f&FC)|SZP[v];return;}
      case 1:return;
      case 2:{const h=this.hl,v=this.gRP(p),c=this.f&FC;let r;
        if(!q){r=h-v-c;this.f=((r>>8)&FS)|(r&0xFFFF?0:FZ)|(r<0?FC:0)|(((h^v^r)>>8)&FH)|(((h^v)&(h^r)&0x8000)?FP:0)|FN;}
        else{r=h+v+c;this.f=((r>>8)&FS)|(r&0xFFFF?0:FZ)|(r>0xFFFF?FC:0)|(((h^v^r)>>8)&FH)|(((h^~v)&(h^r)&0x8000)?FP:0);}
        this.hl=r&0xFFFF;return;}
      case 3:{const n=this.fw();if(!q)this.ww(n,this.gRP(p));else this.sRP(p,this.rw(n));return;}
      case 4:{const v=this.a;this.a=0;this.sub8(v,0);return;}
      case 5:this.pc=this.pop();this.iff1=this.iff2;return;
      case 6:this.im=[0,0,1,2][y&3];return;
      case 7:switch(y){case 0:this.i=this.a;return;case 1:this.r=this.a;return;
        case 2:this.a=this.i;this.f=(this.f&FC)|SZ[this.a]|(this.iff2?FP:0);return;
        case 3:this.a=this.r;this.f=(this.f&FC)|SZ[this.a]|(this.iff2?FP:0);return;
        case 4:{const m=this.rd(this.hl);this.wr(this.hl,(m>>4)|(this.a<<4));this.a=(this.a&0xF0)|(m&15);this.f=(this.f&FC)|SZP[this.a];return;}
        case 5:{const m=this.rd(this.hl);this.wr(this.hl,(m<<4)|(this.a&15));this.a=(this.a&0xF0)|(m>>4);this.f=(this.f&FC)|SZP[this.a];return;}}return;}}
    if(x===2&&z<=1&&y>=4){const inc=(y&1)?-1:1,rep=y>=6;
      if(z===0){this.wr(this.de,this.rd(this.hl));this.de=this.de+inc;this.hl=this.hl+inc;this.bc=this.bc-1;
        this.f=(this.f&(FS|FZ|FC))|(this.bc?FP:0);if(rep&&this.bc)this.pc=(this.pc-2)&0xFFFF;return;}
      const v=this.rd(this.hl),r=(this.a-v)&255;this.hl=this.hl+inc;this.bc=this.bc-1;
      this.f=(this.f&FC)|SZ[r]|((this.a^v^r)&FH)|(this.bc?FP:0)|FN;if(rep&&this.bc&&r)this.pc=(this.pc-2)&0xFFFF;return;}
    // other ED opcodes behave as NOPs here
  }
}

// ---- ZX81 character set as text (graphics drawn separately) ----
const ZXCH=' ▘▝▀▖▌▞▛▒▄▀"£$:?()><=+-*/;,.0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SV={D_FILE:0x400C,DF_CC:0x400E,VARS:0x4010,E_LINE:0x4014,CH_ADD:0x4016,STKBOT:0x401A,STKEND:0x401C,DF_SZ:0x4022,S_POSN:0x4039,RAMTOP:0x4004};

class ZX81{
  static HOLD=300;
  constructor(ramTop=17408){this.ram=new Uint8Array(65536);this.ramTop=ramTop;this.log=[];this.writes=[];
    const self=this;this.cpu=new Z80({read:a=>self.ram[a],write:(a,v)=>self.mwrite(a,v)});}
  mwrite(a,v){if(a<0x4000){this.note(`write to ROM ${a} ignored`);return;}
    if(a>=this.ramTop){this.note(`write beyond 1K RAM at ${a}`);}
    this.ram[a]=v;this.writes.push(a);}
  note(s){if(this.log.length<200)this.log.push(s);}
  w(a){return this.ram[a]|(this.ram[a+1]<<8)} sw(a,v){this.ram[a]=v&255;this.ram[a+1]=(v>>8)&255}
  // program: bytes{addr:value}, remLen = REM body length, code starts at 16514
  load(bytes,remLen,filler,expanded){const r=this.ram;r.fill(0);
    const L=16509;r[L]=0;r[L+1]=1;const len=remLen+2;r[L+2]=len&255;r[L+3]=len>>8;r[L+4]=234;
    for(let i=0;i<remLen;i++)r[16514+i]=filler?filler(i):0;r[16514+remLen]=118;
    for(const[a,v]of bytes)r[a]=v;
    const df=16514+remLen+1;this.sw(SV.D_FILE,df);let q=df;r[q++]=118;
    for(let i=0;i<24;i++){if(expanded)for(let j=0;j<32;j++)r[q++]=0;r[q++]=118;}
    const vars=q;r[vars]=0x80;this.sw(SV.VARS,vars);this.sw(SV.E_LINE,vars+1);r[vars+1]=118;
    this.sw(SV.CH_ADD,vars+1);this.sw(SV.STKBOT,vars+2);this.sw(SV.STKEND,vars+2);
    this.sw(SV.RAMTOP,this.ramTop);r[SV.DF_SZ]=2;this.sw(SV.DF_CC,df+1);this.sw(SV.S_POSN,(24<<8)|33);
    for(let i=0;i<64;i++)r[0x7E+i]=i; // stand-in key table: DECODE returns HL -> char code
    this.line=0;this.col=0;this.writes=[];this.log=[];this.inputs=[];this.inPtr=0;this.waiting=false;}
  loadTape3(code,display){const r=this.ram;r.fill(0);let p=16509;
    const line=(n,body)=>{r[p]=n>>8;r[p+1]=n&255;r[p+2]=(body.length+1)&255;r[p+3]=(body.length+1)>>8;p+=4;for(const b of body)r[p++]=b;r[p++]=118;};
    const rem=new Array(17187-16514).fill(0);for(const[a,v]of code)rem[a-16514]=v;
    line(1,[234,...rem]);line(2,[230]);line(3,[249,212,61]);           // 1 REM <code> / 2 SLOW / 3 RAND USR X
    const df=p;this.sw(SV.D_FILE,df);r[p++]=118;for(let i=0;i<4;i++)r[p++]=118; // rows 0-3 empty
    for(const b of display)r[p++]=b;r[p++]=118;for(let i=0;i<9;i++)r[p++]=118;  // rows 4-14 board, 15-23 empty
    const vars=p;r[p++]=0x7D;r[p++]=0x8F;r[p++]=0x04;r[p++]=0x7E;r[p++]=0;r[p++]=0;r[p++]=0x80; // X = 16959 (approx float), end marker
    this.sw(SV.VARS,vars);this.sw(SV.E_LINE,p);r[p]=118;this.sw(SV.CH_ADD,p);this.sw(SV.STKBOT,p+1);this.sw(SV.STKEND,p+1);
    this.sw(SV.RAMTOP,this.ramTop);r[SV.DF_SZ]=2;for(let i=0;i<64;i++)r[0x7E+i]=i;
    this.line=0;this.col=0;this.writes=[];this.log=[];this.inputs=[];this.inPtr=0;this.waiting=false;return df;}
  call(addr){const c=this.cpu;c.reset();c.iy=0x4000;c.sp=this.ramTop-1;c.push(0x0000);c.pc=addr;this.done=false;this.err=null;this.steps=0;}
  // ROM stand-ins
  rowStart(line){let p=this.w(SV.D_FILE)+1;for(let i=0;i<line;i++){while(this.ram[p]!==118)p++;p++;}return p;}
  makeRoom(at,n){const end=this.w(SV.STKEND);if(end+n>=this.cpu.sp-4){this.fail('4 Out of memory (1K is full)');return false;}
    this.ram.copyWithin(at+n,at,end);for(let i=0;i<n;i++)this.ram[at+i]=0;
    for(const k of['VARS','E_LINE','CH_ADD','STKBOT','STKEND']){const v=this.w(SV[k]);if(v>=at)this.sw(SV[k],v+n);}
    for(let i=at;i<end+n;i++)this.writes.push(i|0x10000);return true;}
  printAt(line,col){if(line>21||col>31){this.fail(`B Integer out of range (AT ${line},${col})`);return;}
    const p=this.rowStart(line);let len=0;while(this.ram[p+len]!==118)len++;
    if(col>len&&!this.makeRoom(p+len,col-len))return;
    this.line=line;this.col=col;this.sw(SV.DF_CC,p+col);this.sw(SV.S_POSN,((24-line)<<8)|(33-col));}
  printA(ch){if(ch===118){this.printAt(this.line+1,0);return;}
    if(this.col>31)this.printAt(this.line+1,0);if(this.err)return;
    const p=this.w(SV.DF_CC);if(this.ram[p]===118&&!this.makeRoom(p,1))return;
    this.ram[p]=ch;this.writes.push(p);this.col++;this.sw(SV.DF_CC,p+1);this.sw(SV.S_POSN,((24-this.line)<<8)|(33-this.col));}
  fail(m){this.err=m;this.done=true;this.note('Report '+m);}
  rom(pc){const c=this.cpu;
    switch(pc){
      case 0x0000:this.done=true;this.note('Returned to BASIC (0/0)');return;
      case 0x0010:this.printA(c.a);break;
      case 0x08F5:this.printAt(c.b,c.c);break;
      case 0x0B6B:{let n=c.bc,d=c.de;while(n--&&!this.err){this.printA(this.ram[d]);d=(d+1)&0xFFFF;}c.de=d;c.bc=0;break;}
      case 0x02BB:{ // KEYBOARD stand-in: next logged key press, or wait. HL=FFFF means no key.
        // A press is held down for HOLD instructions, like a finger on the key; the code polls it repeatedly.
        // Each queued press is held down for HOLD instructions from the moment the program first sees it.
        while(this.inputs[this.inPtr]&&this.inputs[this.inPtr].start!=null&&this.inputs[this.inPtr].start+ZX81.HOLD<=this.steps)this.inPtr++;
        const e=this.inputs[this.inPtr];
        if(!e){this.waiting=true;return 'wait';}          // nothing pressed and nothing queued: idle, no time passes
        if(e.start==null)e.start=this.steps;              // recorded once, so replays are exact
        this.waiting=false;c.hl=e.start<=this.steps?(e.ch&63):0xFFFF;break;}
      case 0x07BD: c.hl=0x7E+(c.c&63);break; // DECODE stand-in: index into key table
      case 0x0724:{let h=c.hl;this.mwrite(h,c.b);h--;this.mwrite(h,c.c);h--;this.mwrite(h,c.e);h--;this.mwrite(h,c.d);c.hl=(h-1)&0xFFFF;break;}
        // tail of the ROM's NEWLINE routine: LD (HL),B / DEC HL / LD (HL),C / DEC HL / LD (HL),E / DEC HL / LD (HL),D / RET
      default:this.fail(`no stand-in for ROM routine at ${pc} (0x${pc.toString(16)})`);return;}
    if(!this.done)c.pc=c.pop();}
  step(){if(this.done)return;const c=this.cpu;
    if(c.pc<0x4000){if(this.rom(c.pc)==='wait')return;this.steps++;return;}
    if(c.pc>=this.ramTop){this.fail(`PC ran off the end of RAM at ${c.pc}`);return;}
    c.step();this.steps++;if(c.halted)this.fail('HALT');}
  snapshot(){const c=this.cpu,regs={};for(const k of Object.keys(c))if(typeof c[k]!=='object'&&typeof c[k]!=='function')regs[k]=c[k];
    return{ram:this.ram.slice(16384,this.ramTop),regs,line:this.line,col:this.col,steps:this.steps,done:this.done,err:this.err,log:this.log.slice(),inPtr:this.inPtr};}
  restore(s){this.ram.set(s.ram,16384);Object.assign(this.cpu,s.regs);Object.assign(this,{line:s.line,col:s.col,steps:s.steps,done:s.done,err:s.err,log:s.log.slice(),inPtr:s.inPtr,waiting:false});}
  // ---- live timeline: keyframes, profile and write provenance recorded as the run advances ----
  initTimeline(K=100){this.K=K;this.tl={keys:[this.snapshot()],K,frontier:0,prof:new Map(),prov:new Map()};this.writes=[];}
  advance(){const tl=this.tl,atF=this.steps===tl.frontier,c=this.cpu,pc=c.pc;let src=pc;
    if(pc<0x4000&&pc!==0){const ret=this.w(c.sp);src={rom:pc,from:(ret-(pc===0x10?1:3))&0xFFFF};}
    const s0=this.steps;this.step();
    if(this.steps===s0){this.writes.length=0;return false;}
    if(atF){tl.frontier=this.steps;tl.prof.set(pc,(tl.prof.get(pc)||0)+1);
      const d0=this.w(SV.D_FILE),d1=this.w(SV.VARS);for(const raw of this.writes){const a=raw&0xFFFF;if(a<d0||a>=d1)continue;let l=tl.prov.get(a);if(!l)tl.prov.set(a,l=[]);const e=[this.steps,src,raw>0xFFFF];
        if(l.length&&l[l.length-1][0]===this.steps)l[l.length-1]=e;else l.push(e);}
      if(this.steps%tl.K===0)tl.keys.push(this.snapshot());}
    this.writes.length=0;return true;}
  seek(k){const tl=this.tl;k=Math.max(0,Math.min(tl.frontier,k));
    if(k<this.steps||k-this.steps>tl.K)this.restore(tl.keys[Math.floor(k/tl.K)]);
    while(this.steps<k&&!this.done){if(!this.advance())break;}}
  // a key typed now: if we are in the past, the future is discarded and re-recorded from here
  press(ch){const tl=this.tl,here=this.steps;
    if(here<tl.frontier){this.inputs=this.inputs.filter(e=>e.start!=null&&e.start<=here);
      tl.keys=tl.keys.filter(k=>k.steps<=here);tl.frontier=here;
      // rebuild profile/provenance up to here so they never include the discarded future
      const target=here;this.restore(tl.keys[0]);tl.frontier=0;tl.keys=[tl.keys[0]];tl.prof=new Map();tl.prov=new Map();
      while(this.steps<target&&!this.done){if(!this.advance())break;}}
    this.inputs.push({start:null,ch});this.waiting=false;}
  writer(a,step){const l=this.tl.prov.get(a);if(!l)return null;let r=null;for(const e of l){if(e[0]<=step)r=e;else break;}return r;}
  screen(){const rows=[];let p=this.w(SV.D_FILE)+1;for(let r=0;r<24;r++){const row=[];while(this.ram[p]!==118&&row.length<40){row.push(this.ram[p]);p++;}p++;rows.push(row);}return rows;}
  screenText(){return this.screen().map(r=>r.map(ch=>{const inv=ch&128,b=ch&127;const t=b<64?ZXCH[b]:'?';return inv?(b===0?'█':t.toLowerCase()):t;}).join(''));}
}

// ---- compact Z80 disassembler (decimal-friendly) ----
const R8=['B','C','D','E','H','L','(HL)','A'],RP=['BC','DE','HL','SP'],RP2=['BC','DE','HL','AF'],CC=['NZ','Z','NC','C','PO','PE','P','M'];
const ALU=['ADD A,','ADC A,','SUB ','SBC A,','AND ','XOR ','OR ','CP '],ROT=['RLC','RRC','RL','RR','SLA','SRA','SLL','SRL'];
const ROMN={0x08F5:'PRINT-AT',0x0B6B:'PR-STRING',0x0010:'PRINT-A',0x02BB:'KEYBOARD',0x07BD:'DECODE',0:'BASIC'};
function disasm(rd,pc,labels={}){const start=pc;const b=()=>rd(pc++&0xFFFF),w=()=>{const v=rd(pc&0xFFFF)|(rd((pc+1)&0xFFFF)<<8);pc+=2;return v;};
  const nm=v=>labels[v]?`${labels[v]}`:ROMN[v]!==undefined?ROMN[v]:String(v);
  let op=b(),ix='';while(op===0xDD||op===0xFD){ix=op===0xDD?'IX':'IY';op=b();}
  const hl=s=>ix?s.replace('(HL)',`(${ix}+d)`).replace('HL',ix):s;
  let t;
  if(op===0xCB){let d='';if(ix)d=b();const o=b(),x=o>>6,y=(o>>3)&7,z=o&7;const r=ix?`(${ix}+${d})`:R8[z];
    t=x===0?`${ROT[y]} ${r}`:`${['','BIT','RES','SET'][x]} ${y},${r}`;}
  else if(op===0xED){const o=b(),x=o>>6,y=(o>>3)&7,z=o&7,p=y>>1,q=y&1;
    if(x===1)t=[`IN ${R8[y]},(C)`,`OUT (C),${R8[y]}`,q?`ADC HL,${RP[p]}`:`SBC HL,${RP[p]}`,q?`LD ${RP[p]},(${w()})`:`LD (${w()}),${RP[p]}`,'NEG',y===1?'RETI':'RETN',`IM ${[0,0,1,2][y&3]}`,['LD I,A','LD R,A','LD A,I','LD A,R','RRD','RLD','NOP','NOP'][y]][z];
    else if(x===2&&z<=3&&y>=4)t=[['LDI','CPI','INI','OUTI'],['LDD','CPD','IND','OUTD'],['LDIR','CPIR','INIR','OTIR'],['LDDR','CPDR','INDR','OTDR']][y-4][z];else t=`DB 237,${o}`;}
  else{const x=op>>6,y=(op>>3)&7,z=op&7,p=y>>1,q=y&1;
    const rr=i=>{if(i===6&&ix){const d=b();const s=d<128?d:d-256;return`(${ix}${s<0?'':'+'}${s})`;}return R8[i];};
    const rel=()=>{const d=b();const s=d<128?d:d-256;return nm((pc+s)&0xFFFF);};
    const T=a=>a();
    if(x===0)t=T([()=>[()=>`NOP`,()=>`EX AF,AF'`,()=>`DJNZ ${rel()}`,()=>`JR ${rel()}`,()=>`JR NZ,${rel()}`,()=>`JR Z,${rel()}`,()=>`JR NC,${rel()}`,()=>`JR C,${rel()}`][y](),
      ()=>q?hl(`ADD HL,${RP[p]}`):hl(`LD ${RP[p]},${w()}`),
      ()=>q?[()=>`LD A,(BC)`,()=>`LD A,(DE)`,()=>hl(`LD HL,(${w()})`),()=>`LD A,(${w()})`][p]():[()=>`LD (BC),A`,()=>`LD (DE),A`,()=>hl(`LD (${w()}),HL`),()=>`LD (${w()}),A`][p](),
      ()=>hl(`${q?'DEC':'INC'} ${RP[p]}`),()=>hl(`INC ${rr(y)}`),()=>hl(`DEC ${rr(y)}`),()=>{const r=rr(y);return hl(`LD ${r},${b()}`);},()=>['RLCA','RRCA','RLA','RRA','DAA','CPL','SCF','CCF'][y]][z]);
    else if(x===1)t=(y===6&&z===6)?'HALT':(()=>{const a=rr(y),c=rr(z);return ix&&(y===6||z===6)?`LD ${a},${c}`:hl(`LD ${a},${c}`);})();
    else if(x===2)t=(()=>{const r=rr(z);return z===6?ALU[y]+r:hl(ALU[y]+r);})();
    else t=T([()=>`RET ${CC[y]}`,()=>q?[()=>`RET`,()=>`EXX`,()=>hl(`JP (HL)`),()=>hl(`LD SP,HL`)][p]():hl(`POP ${RP2[p]}`),()=>`JP ${CC[y]},${nm(w())}`,
      ()=>[()=>`JP ${nm(w())}`,()=>'CB',()=>`OUT (${b()}),A`,()=>`IN A,(${b()})`,()=>hl('EX (SP),HL'),()=>'EX DE,HL',()=>'DI',()=>'EI'][y](),()=>`CALL ${CC[y]},${nm(w())}`,
      ()=>q?(p===0?`CALL ${nm(w())}`:'?'):hl(`PUSH ${RP2[p]}`),()=>ALU[y]+b(),()=>y===2?'RST 16':`RST ${y*8}`][z]);}
  const bytes=[];for(let a=start;a<pc;a++)bytes.push(rd(a&0xFFFF));return{text:t,len:pc-start,bytes};}

if(typeof module!=='undefined')module.exports={Z80,ZX81,disasm,ZXCH,SV};
