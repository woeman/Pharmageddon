// Hanji Ink: mineral pigment and brush line on warm mulberry paper.
const S = 1024;
function rnd(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Mulberry paper. Red: the sheet with its long fibres. Green: soft cloudiness. Blue: grain that catches a dry brush. */
function sheet() {
  const r = rnd(7), one = (paint, bg) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = bg; x.fillRect(0, 0, S, S); paint(x); return x.getImageData(0, 0, S, S).data; };
  const wrap = (x, draw) => { for (const i of [-S, 0, S]) for (const j of [-S, 0, S]) { x.save(); x.translate(i, j); draw(); x.restore(); } };
  const fibre = (x, len, wide, style) => { const px = r() * S, py = r() * S, a = r() * 6.283, pts = [[px, py]]; let d = a, bend = (r() - .5) * .09, X = px, Y = py; for (let i = 0; i < len / 9; i++) { bend += (r() - .5) * .05; bend *= .93; d += bend; X += Math.cos(d) * 9; Y += Math.sin(d) * 9; pts.push([X, Y]); }
    wrap(x, () => { x.strokeStyle = style; x.lineWidth = wide; x.lineCap = 'round'; x.beginPath(); x.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) x.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); x.stroke(); }); };
  const blob = (x, n, lo, hi, tone, al) => { for (let i = 0; i < n; i++) { const px = r() * S, py = r() * S, R = lo + r() * (hi - lo), v = tone(r()); wrap(x, () => { if (px + R < 0 || px - R > S || py + R < 0 || py - R > S) return; const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, `rgba(${v},${v},${v},${al})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(px - R, py - R, 2 * R, 2 * R); }); } };
  const a = one((x) => { blob(x, 160, 30, 130, (v) => (v < .5 ? 100 : 156), .22);
    for (let i = 0; i < 300; i++) fibre(x, 60 + r() * 260, .8 + r() * 1.1, `rgba(255,255,255,${.12 + r() * .25})`);
    for (let i = 0; i < 190; i++) fibre(x, 50 + r() * 330, .7 + r() * 1.2, `rgba(20,20,20,${.12 + r() * .24})`);
    for (let i = 0; i < 26; i++) fibre(x, 90 + r() * 260, 1.7 + r() * 1.5, `rgba(0,0,0,${.24 + r() * .2})`);
    for (let i = 0; i < 40; i++) fibre(x, 6 + r() * 16, 1.6 + r() * 1.8, `rgba(0,0,0,${.3 + r() * .25})`); }, 'rgb(128,128,128)');
  const b = one((x) => blob(x, 420, 18, 150, (v) => (v < .5 ? 0 : 255), .2), 'rgb(128,128,128)');
  const g = one((x) => { blob(x, 26000, 1.5, 5, (v) => (v < .5 ? 0 : 255), .5); }, 'rgb(128,128,128)');
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
  for (let i = 0; i < S * S * 4; i += 4) { im.data[i] = a[i]; im.data[i + 1] = b[i]; im.data[i + 2] = g[i]; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return c;
}
// Neighbourhood colour, about 40 CSS pixels wide: tells a big field (thin wash) from a thing (full pigment). Alpha: how busy it is.
const GATHER = `void main(){ vec2 t=1.6*uPx/uRes; vec4 s=vec4(0); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=uv+(vec2(x,y)-1.5)*t; s+=vec4(texture(uSmooth,q).rgb,min(1.,3.*distance(texture(uFrame,q).rgb,texture(uSmooth,q).rgb))); } o=s/16.; }`;
const WIDE = (src, d) => `void main(){ vec2 t=${d}*4.*uPx/uRes; vec4 s=vec4(0); float w=0.; for(int i=-10;i<=10;i++){ float g=exp(-float(i*i)/42.); s+=g*texture(${src},uv+t*float(i)); w+=g; } o=s/w; }`;
// Rounded dabs laid along the form, for leaves, clouds and other busy places.
const DABS = `void main(){ vec4 f=texture(uFlow,uv); vec2 d=f.xy; float A=f.z*.8; float ra=3.2*(1.+A), rb=3.2/(1.+A); vec2 t=uPx/uRes; vec4 m[8]; vec3 q2[8]; for(int k=0;k<8;k++){ m[k]=vec4(0); q2[k]=vec3(0); }
  for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ vec2 v=vec2(x,y)/3.; float r2=dot(v,v); if(r2>1.15) continue; vec2 off=(d*v.x*ra+vec2(-d.y,d.x)*v.y*rb)*t; vec3 c=texture(uSmooth,uv+off).rgb; float g=exp(-1.6*r2); float an=atan(v.y,v.x);
    for(int k=0;k<8;k++){ float w=r2<.01?.125:max(0.,cos(an-float(k)*.7854)); w=w*w*g; m[k]+=vec4(c*w,w); q2[k]+=c*c*w; } }
  vec4 s=vec4(0); for(int k=0;k<8;k++){ vec3 a=m[k].rgb/m[k].w; vec3 v=abs(q2[k]/m[k].w-a*a); float w=1./(1.+pow(1100.*(v.r+v.g+v.b),4.)); s+=vec4(a*w,w); } o=vec4(s.rgb/s.w,1); }`;
// Fine smoothing that keeps faces and the artist's own lines: first across the form, then along it.
const FINEA = `void main(){ vec2 d=texture(uFlow,uv).xy; vec2 n=vec2(-d.y,d.x)*uPx/uRes*.6; vec3 c=texture(uFrame,uv).rgb, s=vec3(0); float w=0.; for(int i=-3;i<=3;i++){ vec3 v=texture(uFrame,uv+n*float(i)).rgb, e=v-c; float g=exp(-float(i*i)/7.-dot(e,e)*50.); s+=v*g; w+=g; } o=vec4(s/w,1); }`;
const ART = `void main(){ vec3 c=texture(finea,uv).rgb, s=c; float w=1.; vec2 d0=texture(uFlow,uv).xy;
  for(int k=0;k<2;k++){ vec2 q=uv,d=k==0?d0:-d0; for(int i=1;i<=4;i++){ q+=d*uPx/uRes; vec3 v=texture(finea,q).rgb,e=v-c; float g=exp(-float(i*i)/14.-dot(e,e)*60.); s+=v*g; w+=g; vec2 n=texture(uFlow,q).xy; d=dot(n,d)<0.?-n:n; } }
  vec3 z=texture(uSmooth,uv).rgb, zh=hsv(z); float who=max(max(smoothstep(.17,.21,zh.x)*(1.-smoothstep(.34,.40,zh.x))*smoothstep(.25,.4,zh.y)*smoothstep(.3,.5,zh.z),teal(z)),smoothstep(.75,.9,luma(z))*(1.-smoothstep(.1,.25,zh.y)));
  float busy=.72*smoothstep(.36,.60,texture(wide,uv).a)*mix(.12,1.,smoothstep(.52,.70,uv.y))*(1.-.6*who); o=vec4(mix(s/w,texture(dabs,uv).rgb,busy),busy); }`;
const PIG = `
const vec3 PERSIMMON=vec3(.88,.44,.26), OCHRE=vec3(.88,.68,.34), MOSS=vec3(.47,.58,.31), INDIGO=vec3(.30,.41,.58), PLUM=vec3(.55,.37,.54), TEAL=vec3(.03,.56,.52);
vec3 pigment(float h){ // hue goes to the nearest pot of paint, with short blends between
  vec3 c=PERSIMMON; c=mix(c,OCHRE,smoothstep(.07,.115,h)); c=mix(c,MOSS,smoothstep(.17,.215,h)); c=mix(c,INDIGO,smoothstep(.42,.50,h)); c=mix(c,PLUM,smoothstep(.68,.735,h)); return mix(c,PERSIMMON,smoothstep(.93,.97,h)); }
void main(){ vec4 A=texture(art,uv); vec3 c=A.rgb, w=texture(wide,uv).rgb; vec3 k=mix(texture(uSmooth,uv).rgb,texture(dabs,uv).rgb,.6); // line and tone from the fine picture, colour from the simple one
  vec3 hc=hsv(c), hk=hsv(k); float tc=teal(c); k=mix(k,c,max(tc,smoothstep(.22,.42,hc.y*hc.z-hk.y*hk.z)));
  vec3 h=hsv(k); float L=luma(c), W=luma(w), Lk=luma(k), C=h.y*h.z;
  float d=distance(c,w), thing=smoothstep(.08,.38,max(d,distance(k,w))), far=A.a;
  float teal_=teal(k);
  float strong=pow(smoothstep(.02,.55,C*1.1+h.y*h.y*.25),.75);
  float green=smoothstep(.17,.22,h.x)*(1.-smoothstep(.36,.42,h.x));
  float amt=strong*mix(mix(.17,.56,smoothstep(.40,.72,Lk)),1.+.35*green,thing)*mix(1.,.5,far); amt=min(max(amt,teal_*mix(.45,1.,thing)),1.);
  float cream=smoothstep(.03,.06,h.x)*(1.-smoothstep(.16,.19,h.x))*(1.-smoothstep(.16,.30,C))*smoothstep(.55,.75,Lk); amt*=1.-.75*cream;
  amt+=.13*strong*(1.-thing)*smoothstep(.5,.56,h.x)*(1.-smoothstep(.66,.70,h.x))*(1.-teal_);
  vec3 p=mix(pigment(h.x),TEAL,teal_);
  // A wide red area thins to apricot, so skies and suns stay quiet and only small things are truly red.
  vec3 hw=hsv(w); float reds=max(1.-smoothstep(.05,.09,hw.x),smoothstep(.93,.96,hw.x))*smoothstep(.28,.55,hw.y*hw.z)*max(1.-smoothstep(.06,.10,h.x),smoothstep(.93,.96,h.x)); p=mix(p,vec3(.95,.71,.50),reds*.8); p=mix(p,mix(INDIGO,TEAL,.45),teal_*(1.-smoothstep(.40,.58,h.z))*.8);
  // Darkness: a small dark thing is black ink, a wide dark field is only a thin grey wash. Far things are misty.
  float coloured=smoothstep(.12,.40,C);
  float dark=1.-smoothstep(.04,.60,L); float ink=dark*smoothstep(.10,.46,(W-L)/(W+.09))*(1.-.6*coloured)*mix(1.,.3,far); float field=(1.-smoothstep(.0,.5,L))*mix(.40,.05,coloured)*mix(1.,.5,far);
  vec3 T=mix(vec3(1),p,amt); T*=mix(vec3(1),p*p*1.3,coloured*dark*smoothstep(.02,.2,W-L)*.5*amt); T*=mix(vec3(1),vec3(.15,.14,.15),ink*(1.-.8*teal_)*mix(.60,.96,smoothstep(.10,.26,W+.6*coloured+.5*smoothstep(.0,.1,C)*0.))); T*=mix(vec3(1),vec3(.50,.50,.52),field*(1.-ink)*mix(1.,.35+1.1*texture(sheet,gl_FragCoord.xy*2./uPx/900.+.2).g,1.-thing));
  float skin=smoothstep(.02,.04,h.x)*(1.-smoothstep(.085,.11,h.x))*smoothstep(.45,.6,Lk)*(1.-smoothstep(.55,.75,h.y));
  T=mix(T,mix(T,vec3(.99,.80,.66),.55)*mix(1.,.9,ink),skin*thing);
  float hair=smoothstep(.07,.24,L-luma(texture(uSmooth,uv).rgb))*(1.-smoothstep(.22,.42,W))*(1.-far); T*=mix(vec3(1),vec3(.2,.19,.2),hair*.92);
  float white=(1.-hair)*smoothstep(.68,.88,L)*(1.-smoothstep(.10,.26,hsv(c).y))*smoothstep(.05,.22,d)*mix(1.,.5,far);
  o=vec4(T,white); }`;
// Brush line: difference across the edge, then drawn out along it so that strokes join up. Pressure comes and goes.
const ACROSS = `float g(vec2 q){ vec3 c=texture(art,q).rgb; return luma(c)*.85+.18*(c.r-c.b)+.1*c.g; }
float hair(vec2 q){ return smoothstep(.09,.26,abs(luma(texture(art,q).rgb)-luma(texture(uSmooth,q).rgb))); }
void main(){ vec4 f=texture(uFlow,uv); float busy=texture(art,uv).a; vec2 n=vec2(-f.y,f.x)*uPx/uRes; float press=noise(gl_FragCoord.xy/uPx/26.); float s=mix(.45,1.25,smoothstep(.15,.85,press))*mix(.75,1.15,smoothstep(.1,.6,f.a)); float a=0.,b=0.,wa=0.,wb=0.;
  for(int i=-7;i<=7;i++){ float d=float(i)*.55; float v=g(uv+n*d); float x=exp(-d*d/(2.*s*s)), y=exp(-d*d/(2.*s*s*2.9)); a+=v*x; wa+=x; b+=v*y; wb+=y; }
  vec4 W=texture(wide,uv); float night=1.-smoothstep(.22,.42,luma(W.rgb)); float dif=b/wb-a/wa, plain=1.-mix(.8,.95,night)*max(hair(uv),max(hair(uv+n*2.),hair(uv-n*2.))); vec2 r=n*mix(1.4,2.2,press); float e=f.a-.5*(texture(uFlow,uv+r).a+texture(uFlow,uv-r).a);
  float form=smoothstep(.05,.22,e)*.34*smoothstep(.25,.6,press)*(1.-busy);
  o=vec4(clamp(max(dif*mix(10.,4.,max(busy,smoothstep(.12,.42,W.a))),form)*plain,0.,1.),busy,g(uv),1); }`;
const ALONG = `void main(){ vec2 t=uPx/uRes; vec4 c=texture(across,uv), f=texture(uFlow,uv); float s=c.r, w=1.; float reach=mix(1.5,22.,smoothstep(.45,.85,f.z));
  for(int k=0;k<2;k++){ vec2 q=uv, d=k==0?f.xy:-f.xy; for(int i=1;i<=6;i++){ q+=d*t*.9; vec3 v=texture(across,q).rgb; float e2=v.b-c.b, g=exp(-float(i*i)/reach-e2*e2*45.); s+=g*v.r; w+=g; vec2 e=texture(uFlow,q).xy; d=dot(e,d)<0.?-e:e; } }
  o=vec4(s/w,c.g,0,1); }`;
const FINAL = `void main(){ vec2 px=gl_FragCoord.xy/uPx; vec4 sh=texture(sheet,px/512.); vec4 sh2=texture(sheet,px/233.+.37);
  // The wash strays a little from the drawing, as a loaded brush does.
  vec2 wob=(vec2(noise(px/9.),noise(px/9.+31.))-.5)*1.8*uPx/uRes; vec2 q=uv+wob; vec4 m=texture(pig,q); vec3 T=m.rgb;
  vec3 near=vec3(0); for(int i=0;i<8;i++){ float a=float(i)*.7854+.3; near+=texture(pig,q+vec2(cos(a),sin(a))*3.6*uPx/uRes).rgb; } near/=8.;
  float pool=clamp(luma(near)-luma(T),0.,.4);
  float cloud=sh2.g-.5;
  T=pow(max(T,.001),vec3(1.+cloud*1.1)); T*=1.-pool*.7;
  vec3 paper=vec3(.972,.928,.840)*(1.+(sh.r-.5)*.24+(sh.g-.5)*.05);
  vec3 col=paper*T; col=mix(col,vec3(.996,.986,.96)*(1.+(sh.r-.5)*.06),m.a*.92);
  col*=1.+(sh.b-.5)*.16*(1.-luma(T));
  vec2 al=texture(along,uv+wob*.25).rg; float l=al.r; float med=teal(texture(art,uv).rgb); float dry=(sh.b*.6+sh2.b*.4-.5)*.12; float e=smoothstep(.13,.24,l+dry);
  // Light touches leave grey, a pressed brush leaves black.
  vec3 stroke=mix(vec3(.47,.43,.40),vec3(.115,.105,.11),smoothstep(.10,.34,texture(uFlow,uv+wob*.25).a*.75+l*.35)); stroke=mix(stroke,vec3(.40,.38,.38),al.g*.6);
  col=mix(col,min(col,stroke*(1.+(sh.r-.5)*.3)),e*mix(.94,.62,al.g)*(1.-.85*med));
  // Fine marks - eyes, lettering, stitches - straight from a small brush; pale ones on a dark ground turn to ink as well.
  vec4 a=texture(art,uv); float sm=luma(texture(uSmooth,uv).rgb), la=luma(a.rgb); float fine=smoothstep(.09,.28,sm-la)*(1.-smoothstep(.35,.6,la)); fine=max(fine,smoothstep(.09,.28,la-sm)*(1.-smoothstep(.22,.42,luma(texture(wide,uv).rgb))));
  col=mix(col,vec3(.13,.12,.125),fine*.9*(1.-a.a)*(1.-med)); 
  o=vec4(col,1); }`;
// ---- Buttons and panels: paper labels, a brushed edge and a seal-red accent. ----
const scope = (id, rules) => rules.trim().split('\n').filter((l) => l.trim() && !l.trim().startsWith('//')).map((l) => { const i = l.indexOf('{'), [sel, pseudo = ''] = l.slice(0, i).trim().split('|'); return `html[data-restyle="${id}"]${sel.startsWith('@') ? '[data-game="' + sel.slice(1).split(' ')[0] + '"] :is(' + sel.slice(sel.indexOf(' ') + 1) + ')' : sel === ':root' ? '' : ` :is(${sel})`}${pseudo} ${l.slice(i)}`; }).join('\n');
const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' fill='none'>${body}</svg>`)}")`;
const FIBRE = svg(220, 160, `<g stroke-linecap='round'><path d='M-10 40C40 10 70 60 130 34S200 20 230 44M20 150C60 120 90 140 120 110S190 90 230 118' stroke='#fff' stroke-width='1.2' opacity='.5'/><path d='M12 78C50 96 66 60 104 82M150 12C168 30 160 52 188 66M60 128C78 140 96 122 112 134M176 140C190 128 206 142 214 130' stroke='#8a7450' stroke-width='.9' opacity='.22'/><path d='M34 22l9 4M142 96l7-6M92 56l5 7M200 88l8 1M24 112l4 8' stroke='#6d5a3c' stroke-width='1.3' opacity='.38'/></g>`);
// An abstract seal: a mortar, its pestle and three grains. No writing.
const SEAL = svg(40, 40, `<path d='M5 3.6C14 2 27 3.2 35.4 4.2 37.6 13 36.4 27 36 35.6 26 37.4 13 36.4 4 36.2 2.6 26 3.6 13 5 3.6Z' fill='#b2301f'/><path d='M10 19h20M12.5 19c0 7 3 11 7.5 11s7.500-4 7.500-11M20 19l7.500-10.500' stroke='#fbf1de' stroke-width='2.800' stroke-linecap='round' stroke-linejoin='round'/><circle cx='13' cy='11' r='1.800' fill='#fbf1de'/><circle cx='18' cy='8.500' r='1.500' fill='#fbf1de'/>`);
// Pale pigment, lifted shadows and a dark line where tones meet, for pictures that never reach the canvas.
const CSS = scope('hanji', `
:root{ color-scheme: light; --ink: #231e1f; --plum: #efe3cb; --deep: #efe3cb; --night: #efe3cb; --satin: #efe3cb; --gold: #e3b66a; --teal: #0b7a70; --paper: #fbf3e1; --cloth: #fbf3e1; --card: #fbf3e1; --lilac: #4c4245; --lime: #b2301f; --edge: #231e1f; --thread: #231e1f; --rust: #9c2a1a; --pink: #b2301f; --sheen: none; --hue: #231e1f; --shout: "Potta One", "Bangers", sans-serif; --sign: "Potta One", sans-serif; --pixel: Barlow, system-ui, sans-serif; --logo: "Potta One", sans-serif; --lump: 9px 12px 8px 13px / 12px 8px 13px 9px; --clay: none; --lift: none; --wob: 9px 12px 8px 13px / 12px 8px 13px 9px; --glow: 0 0 3px #fbf3e1, 0 0 3px #fbf3e1, 0 0 6px #fbf3e1, 0 0 9px #fbf3e1, 0 0 14px #fbf3e1; }
body{ background: #efe3cb !important; color: var(--ink) !important; }
#game{ background: #efe3cb !important; }
// Labels
.go, .button, .chip, #act, #do, .round, #pause, #slam, #jump, #run button, #pestle, #next, #speed, .extra, .move, .choices button, #tray .seed, .lump, #yard button, .ware, .choice, .reel, .route, .level, .night, .sheet, .round-card, .pane, .way button, .rack, .job, .look, .how, .row:is(button), .pick button, .habit, .person, .seat, .coin{ background: ${FIBRE} 0 0 / 220px 160px, #fbf3e1 !important; color: var(--ink) !important; border: solid var(--ink) !important; border-width: 2px 2.5px 3px 2px !important; border-radius: var(--wob) !important; box-shadow: 0 2px 5px #4a3a2230 !important; outline-color: #0000; text-shadow: none !important; -webkit-text-stroke: 0 !important; }
.go, .button, #act, .choices button, #next, .extra.sig, #do.ready{ font-family: var(--shout) !important; font-weight: 400 !important; letter-spacing: 0 !important; }
.go:not(.quiet), .button:not(.quiet), #act, .chip.gold, .extra.sig, #next:not(:disabled), .move, .on:is(.lump, .chip, .seed, .coin, .rack, .look), .done:is(.pane, .night, .reel, .route){ background: ${FIBRE} 0 0 / 220px 160px, linear-gradient(100deg, #e9bf78, #e3b066 60%, #dba659) !important; }
.go:not(.quiet){ position: relative; padding-left: 50px !important; padding-right: 50px !important; }
.go:not(.quiet)|::before{ content: ""; position: absolute; left: 11px; top: 50%; width: 30px; height: 30px; margin-top: -15px; background: ${SEAL} 50% / contain no-repeat; }
:is(button, .go):disabled{ background: #ddd0b7 !important; color: #5a4f4c !important; border-color: #8f8274 !important; }
:is(button, a, .button):focus-visible{ outline: 3px solid #b2301f !important; outline-offset: 2px; }
.round, #pause, #jump, #do, #yard button, #slam, #pad #slam{ border-radius: 50% 47% 52% 48% / 48% 52% 47% 51% !important; }
#act.cure{ background: ${FIBRE}, #a9d5c8 !important; }
@runner #slam{ border-radius: var(--wob) !important; }
@league #slam{ border-radius: var(--wob) !important; }
#slam i, #pestle i, #next > i{ background: #cf5b41 !important; opacity: .55; }
#slam span, #pestle span, .move b, .move small, .extra{ color: var(--ink) !important; text-shadow: none !important; }
// Lettering on the painting
.money, .shift, .shift small, .money small, #night b, #night small, #tokens, #score, .door b, #tip:not(.lump), #sub, #area, .bubble.money{ color: var(--ink) !important; text-shadow: var(--glow) !important; -webkit-text-stroke: 0 !important; filter: none !important; }
#hud .money, #tokens{ color: #8a2415 !important; }
#hud, #tray|::before{ --x: 0; }
#hud|::before{ display: none !important; }
#banner, #shout, h1, h2, h3{ font-family: var(--shout) !important; font-weight: 400 !important; color: var(--ink) !important; text-shadow: var(--glow) !important; -webkit-text-stroke: 0 !important; filter: none !important; }
h1{ color: #9c2a1a !important; } h1 + h2{ color: var(--ink) !important; }
.bar, .board .bar, #score .bar{ background: #fbf3e1 !important; border: 2px solid var(--ink) !important; border-radius: 6px 4px 7px 5px !important; box-shadow: none !important; }
.bar i{ background: #b2301f !important; box-shadow: none !important; }
.board, .count, #hint, #tip, #tell, #next:is(p, div), .side, #list li, #cutin blockquote, .bubble, #talk, #info, .meet, .him, .reveal, .paper, .keys div, .mate, .newlook, #counter{ background: ${FIBRE} 0 0 / 220px 160px, #fbf3e1 !important; color: var(--ink) !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: 0 2px 6px #4a3a2230 !important; outline: 0 !important; text-shadow: none !important; }
.board, .board small, .side header em, #tell small, #tally small, .howto{ color: var(--ink) !important; }
.bubble.zombie{ background: ${FIBRE}, #cdd6a4 !important; } .bubble.pet{ background: #efc9b8 !important; }
.bubble.money{ background: none !important; border: 0 !important; box-shadow: none !important; }
// Trays and full sheets
#tray, #show, #controls{ background: ${FIBRE} 0 0 / 220px 160px, #f0e4cb !important; border-color: var(--ink) !important; color: var(--ink); box-shadow: 0 -1px 0 #231e1f, 0 -5px 14px #4a3a2226 !important; }
@match #tray{ background: none !important; box-shadow: none !important; }
#panel.dim{ background: ${FIBRE} 0 0 / 330px 240px, #f3e8d0f2 !important; color: var(--ink) !important; }
.card, .card p, .quote, dl, dt, .label, .cash, .to{ color: var(--ink) !important; text-shadow: none !important; }
dd, .ware em, .card2 em, .choice em, .rack em, .job em, .no{ color: #8a2415 !important; font-family: var(--shout) !important; }
#panel:not(.dim) .title .card, .title .card{ text-shadow: var(--glow) !important; color: var(--ink) !important; }
.title .card p{ text-shadow: var(--glow) !important; }
@swipe .shift{ font-size: 18px !important; white-space: nowrap; }
@glide .money{ background: ${FIBRE} 0 0 / 220px 160px, #fbf3e1 !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; font-size: 23px !important; padding: 6px 9px !important; }
@glide .money small{ font-size: 12px !important; text-shadow: none !important; }
@glide .board{ min-width: 0 !important; } @glide .board span{ font-size: 21px !important; } 
@glide .board small{ font-size: 12px !important; }
.person .name, .stars{ color: var(--ink) !important; background: #fbf3e1; text-shadow: none !important; left: 0 !important; right: 0 !important; bottom: 0 !important; padding: 1px 0 2px; }
#banner:not(.on){ visibility: hidden; }
// The battle paints its scene with pictures, not a canvas, so it gets the nearest thing in CSS.
@battle #cutin{ background: #f3e8d0d9 !important; }
@battle #cutin .band{ background: ${FIBRE} 0 0 / 330px 240px, linear-gradient(90deg, #e9c79a, #d99a86) !important; border-color: var(--ink) !important; outline: 0 !important; }
@battle #cutin cite{ color: #9c2a1a !important; }
`);
// Title pages keep their painted poster, so the words need paper behind them.
const TITLE = `html[data-restyle="hanji"] .title h1 { font-size: clamp(28px, 10.4vw, 60px) !important; } html[data-restyle="hanji"] .title .card > p:not(.caution) { background: #f4ead2ee !important; color: #2a1c14 !important; text-shadow: none !important; padding: 6px 10px; border-radius: 4px; }`;
export default {
  id: 'hanji', name: 'Hanji Ink', calm: true, base: 'paper',
  blurb: 'Soft mineral paint and a loose black brush line on warm mulberry paper.',
  textures: { sheet },
  passes: [
    { name: 'gather', scale: .125, frag: GATHER }, { name: 'wide0', scale: .125, frag: WIDE('gather', 'vec2(1,0)') }, { name: 'wide', scale: .125, frag: WIDE('wide0', 'vec2(0,1)') },
    { name: 'dabs', scale: .5, frag: DABS }, { name: 'finea', scale: 1, frag: FINEA }, { name: 'art', scale: 1, frag: ART },
    { name: 'pig', scale: .5, frag: PIG }, { name: 'across', scale: 1, frag: ACROSS }, { name: 'along', scale: 1, frag: ALONG }, { name: 'final', frag: FINAL },
  ],
  css: CSS + TITLE,
};
