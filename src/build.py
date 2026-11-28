import os
H=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(H,'page.html')).read()
strip=lambda t:'\n'.join(l for l in t.split('\n') if not l.startswith("if(typeof module!=='undefined')"))
emu=strip(open(os.path.join(H,'emu.js')).read());prog=strip(open(os.path.join(H,'part1.js')).read());p2=strip(open(os.path.join(H,'part2.js')).read());p3=strip(open(os.path.join(H,'part3.js')).read())
prog=prog.replace("// Figure 7 machine code, Your Computer Dec 1982 (David Horne), part 1: board display","// Chess in 1K, part 1 (board display). Machine code (c) David Horne 1982, Your Computer, Dec 1982.\n// Reproduced for non-commercial study; NOT covered by the MIT licence of 1K Chess Lab.")
open(os.path.join(H,'..','index.html'),'w').write(s.replace("/*EMU*/",emu+"\n"+prog+"\n"+p2+"\n"+p3))
