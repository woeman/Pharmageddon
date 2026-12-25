// Old Apothecary: a hand-tinted copper-plate engraving from a medicine catalogue.
const S = 512;
function rnd(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Aged stock. Red: mottling and foxing. Green: fine laid texture. */
function stock() {
  const r = rnd(21), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = 'rgb(128,128,0)'; x.fillRect(0, 0, S, S);
  const blob = (n, lo, hi, col) => { for (let i = 0; i < n; i++) { const px = r() * S, py = r() * S, R = lo + r() * (hi - lo), v = col(r()); for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) { const X = px + a, Y = py + b; if (X + R < 0 || X - R > S || Y + R < 0 || Y - R > S) continue; const g = x.createRadialGradient(X, Y, 0, X, Y, R); g.addColorStop(0, `rgba(${v})`); g.addColorStop(1, `rgba(${v.replace(/[^,]+$/, '0')})`); x.fillStyle = g; x.fillRect(X - R, Y - R, 2 * R, 2 * R); } } };
  blob(120, 30, 120, (v) => (v < .5 ? '70,128,0,.2' : '180,128,0,.2')); blob(16, 3, 11, () => '20,110,0,.4'); blob(60, 1, 3, () => '30,100,0,.4'); blob(9000, .8, 2.2, (v) => (v < .5 ? '110,60,0,.35' : '140,200,0,.35')); return c;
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
// A fine burin outline of even weight: difference across the edge, then drawn out along it.
const ACROSS = `float g(vec2 q){ vec3 c=texture(art,q).rgb; return luma(c)*.85+.18*(c.r-c.b)+.1*c.g; }
float hair(vec2 q){ return smoothstep(.09,.26,abs(luma(texture(art,q).rgb)-luma(texture(uSmooth,q).rgb))); }
void main(){ vec4 f=texture(uFlow,uv); float busy=texture(art,uv).a; vec2 n=vec2(-f.y,f.x)*uPx/uRes; float s=mix(.5,.85,smoothstep(.1,.6,f.a)); float a=0.,b=0.,wa=0.,wb=0.;
  for(int i=-6;i<=6;i++){ float d=float(i)*.45; float v=g(uv+n*d); float x=exp(-d*d/(2.*s*s)), y=exp(-d*d/(2.*s*s*2.9)); a+=v*x; wa+=x; b+=v*y; wb+=y; }
  float dif=b/wb-a/wa, plain=1.-.85*max(hair(uv),max(hair(uv+n*2.),hair(uv-n*2.))); vec2 r=n*1.4; float e=f.a-.5*(texture(uFlow,uv+r).a+texture(uFlow,uv-r).a);
  o=vec4(clamp(max(dif*mix(10.,4.,max(busy,smoothstep(.12,.42,texture(wide,uv).a))),smoothstep(.05,.2,e)*.4*(1.-busy))*plain,0.,1.),busy,g(uv),1); }`;
const ALONG = `void main(){ vec2 t=uPx/uRes; vec4 c=texture(across,uv), f=texture(uFlow,uv); float s=c.r, w=1.; float reach=mix(1.5,22.,smoothstep(.45,.85,f.z));
  for(int k=0;k<2;k++){ vec2 q=uv, d=k==0?f.xy:-f.xy; for(int i=1;i<=6;i++){ q+=d*t*.9; vec3 v=texture(across,q).rgb; float e2=v.b-c.b, g=exp(-float(i*i)/reach-e2*e2*45.); s+=g*v.r; w+=g; vec2 e=texture(uFlow,q).xy; d=dot(e,d)<0.?-e:e; } }
  o=vec4(s/w,c.g,0,1); }`;

// A soft picture of the light, used to push the engraved lines so that they wrap round each form.
const RELIEF = (src, d) => `void main(){ vec2 t=${d}*1.5*uPx/uRes; float s=0., w=0.; for(int i=-9;i<=9;i++){ float g=exp(-float(i*i)/34.); s+=g*${src === 'art' ? 'luma(texture(art,uv+t*float(i)).rgb)' : `texture(${src},uv+t*float(i)).r`}; w+=g; } o=vec4(s/w,0,0,1); }`;
// Red: darkness to engrave. Green, blue: which wash and how much. Alpha: solid black.
const TONE = `void main(){ vec4 A=texture(art,uv); vec3 c=A.rgb, w=texture(wide,uv).rgb; float L=luma(c), W=luma(w), d=distance(c,w), thing=smoothstep(.08,.36,d); vec3 h=hsv(c); float C=h.y*h.z; L=mix(pow(L,.70),L,smoothstep(.10,.28,W)); // night scenes keep some light in them
  float D=1.-smoothstep(.02,.97,L), col=smoothstep(.10,.32,C); D=mix(min(D*.84,mix(.80,.50,col)),D,thing); // wide fields stay open, coloured ones most of all
  vec3 hw=hsv(w); float blue=smoothstep(.54,.57,hw.x)*(1.-smoothstep(.68,.71,hw.x))*smoothstep(.55,.75,hw.y)*smoothstep(.3,.5,hw.z)*(1.-A.a); D=mix(D,mix(.24,D*.9,thing),blue); // a blueprint is mostly bare paper
  D*=mix(1.,.80,smoothstep(.15,.45,C)); D=mix(D,.12+D*.62,A.a*.8);
  D+=clamp((W-L)*.35,-.12,.2);
  float black=(1.-smoothstep(.05,.24,L))*smoothstep(.12,.42,(W-L)/(W+.09))*(1.-.8*A.a)*(1.-smoothstep(.18,.4,C));
  // Each kind of surface is cut in its own direction, as an engraver would.
  vec3 k=hsv(mix(texture(uSmooth,uv).rgb,texture(dabs,uv).rgb,.7)); float kc=k.y*k.z; float way=.5; if(kc>.09){ way=k.x<.17&&k.x>.055?1.:(k.x<.055||k.x>.70)?0.:.5; }
  o=vec4(clamp(D,0.,1.),mix(way,.5,step(.45,A.a)),0,black); }`;
const TINT = `void main(){ vec3 c=mix(texture(uSmooth,uv).rgb,texture(dabs,uv).rgb,.6), f=texture(art,uv).rgb, w=texture(wide,uv).rgb; vec3 h=hsv(c); float C=h.y*h.z, thing=smoothstep(.08,.34,distance(c,w));
  float t=max(teal(c),teal(f)); float x=h.x;
  float amt=smoothstep(.05,.34,C)*mix(.42,1.,thing);
  float green=smoothstep(.17,.215,x)*(1.-smoothstep(.40,.46,x)), ochre=smoothstep(.055,.085,x)*(1.-smoothstep(.17,.215,x)), rose=max(1.-smoothstep(.055,.085,x),smoothstep(.70,.80,x));
  rose*=1.-.85*smoothstep(.68,.72,x)*(1.-smoothstep(.86,.92,x))*(1.-thing); // purple ground is left bare
  vec3 T=vec3(1); T=mix(T,vec3(.95,.80,.52),ochre*amt*.9); T=mix(T,mix(vec3(.93,.70,.66),vec3(.83,.50,.55),thing*smoothstep(.68,.74,x)*(1.-smoothstep(.93,.97,x))),rose*min(1.,amt*mix(.85,1.6,thing*smoothstep(.68,.74,x)))); T=mix(T,vec3(.70,.80,.46),green*min(1.,amt*mix(.7,1.35,thing))); T=mix(T,vec3(.80,.85,.86),smoothstep(.5,.55,x)*(1.-smoothstep(.68,.74,x))*amt*.45);
  T=mix(T,vec3(.30,.74,.69),t*mix(.4,1.,thing)); o=vec4(T,t); }`;
const FINAL = `
// One set of engraved lines. ph counts lines; cover is how much of the gap the ink fills. Widths are true on screen, so nothing turns to mush.
float lines(float ph, float cover, float wob){ float px=min(length(vec2(dFdx(ph),dFdy(ph))),.34); float d=abs(fract(ph)-.5)*2.; float half_=clamp(cover,0.,1.); return smoothstep(-1.,1.,(half_-(1.-d))/(px*1.3+1e-4))*smoothstep(.02,.09,cover+wob); }
void main(){ vec2 px=gl_FragCoord.xy/uPx; vec4 st=texture(stock,px/256.); vec4 t=texture(tone,uv); float D=t.r; float B=texture(relief,uv).r;
  float sway=noise(px/70.)*1.6;
  const float GAP=3.4;
  float a=(px.y*.985+px.x*.17)/GAP+B*7.+sway, b=(px.x*.80-px.y*.60)/(GAP*1.06)+B*5.+sway, c=(px.x*.52+px.y*.855)/(GAP*1.1)-B*4.;
  if(t.g<.25) a=(px.y*.90-px.x*.44)/GAP+B*7.+sway; else if(t.g>.75) a=(px.y*.42+px.x*.91)/GAP+B*6.+sway;
  D*=1.+(noise(px/95.+3.)-.5)*.45*(1.-smoothstep(.85,1.,D)); // the plate wears unevenly
  float wob=(noise(px/3.)-.5)*.05;
  float ink=lines(a,smoothstep(.10,.95,D)*.74+wob*step(.1,D),wob);
  ink=max(ink,lines(b,smoothstep(.50,1.,D)*.58,wob)); ink=max(ink,lines(c,smoothstep(.80,1.05,D)*.42,wob));
  ink=max(ink,smoothstep(.35,.6,t.a));
  vec2 al=texture(along,uv).rg; float edge=smoothstep(.17,.26,al.r)*mix(1.,.7,al.g);
  vec4 A=texture(art,uv); float sm=luma(texture(uSmooth,uv).rgb), la=luma(A.rgb); float fine=smoothstep(.08,.22,sm-la)*(1.-smoothstep(.50,.78,la))*(1.-A.a); float lit=smoothstep(.08,.24,la-sm)*(1.-A.a);
  vec3 hw=hsv(texture(wide,uv).rgb); float blue=smoothstep(.54,.57,hw.x)*(1.-smoothstep(.68,.71,hw.x))*smoothstep(.55,.75,hw.y)*smoothstep(.3,.5,hw.z);
  ink=max(ink*(1.-.9*lit*(1.-blue)),max(edge*(1.-lit),max(fine,lit*blue)));
  vec2 off=vec2(.9,-.7)*uPx/uRes; vec4 T=texture(tint,uv+off); // the colourist never quite met the line
  vec3 paper=vec3(.945,.895,.775)*(1.+(st.r-.5)*vec3(.10,.15,.26)+(st.g-.5)*.05); paper=mix(paper,vec3(.995,.972,.905),.85*smoothstep(.8,.95,la)*smoothstep(.05,.2,distance(A.rgb,texture(wide,uv).rgb)));
  vec3 col=paper*mix(T.rgb,vec3(1),.0)*(1.+(noise(px/22.)-.5)*.06*(1.-luma(T.rgb))*4.);
  col=mix(col,vec3(.135,.095,.075),ink*(.93+(st.g-.5)*.25)); o=vec4(col,1); }`;
const scope = (id, rules) => rules.trim().split('\n').filter((l) => l.trim() && !l.trim().startsWith('//')).map((l) => { const i = l.indexOf('{'), [sel, pseudo = ''] = l.slice(0, i).trim().split('|'); return `html[data-restyle="${id}"]${sel.startsWith('@') ? '[data-game="' + sel.slice(1).split(' ')[0] + '"] :is(' + sel.slice(sel.indexOf(' ') + 1) + ')' : sel === ':root' ? '' : ` :is(${sel})`}${pseudo} ${l.slice(i)}`; }).join('\n');
const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' fill='none'>${body}</svg>`)}")`;
const LABEL = (ink, fill, inner) => svg(60, 60, `<path d='M13 1.5H47A11.500 11.500 0 0 0 58.500 13V47A11.500 11.500 0 0 0 47 58.500H13A11.500 11.500 0 0 0 1.500 47V13A11.500 11.500 0 0 0 13 1.500Z' fill='${fill}' stroke='${ink}' stroke-width='2.600'/><path d='M16.500 6.500H43.500A12.500 12.500 0 0 0 53.500 16.500V43.500A12.500 12.500 0 0 0 43.500 53.500H16.500A12.500 12.500 0 0 0 6.500 43.500V16.500A12.500 12.500 0 0 0 16.500 6.500Z' stroke='${inner ?? ink}' stroke-width='1.100'/><g fill='${inner ?? ink}'><circle cx='5' cy='5' r='1.900'/><circle cx='55' cy='5' r='1.900'/><circle cx='5' cy='55' r='1.900'/><circle cx='55' cy='55' r='1.900'/></g>`);
const INK = '#24180f', CREAM = '#f5ead0';
// A flourish of leaves either side of a chemist's flask, for the main button.
const FLOURISH = svg(34, 30, `<g stroke='${INK}' stroke-width='1.600' stroke-linecap='round' stroke-linejoin='round'><path d='M13.500 4h7M15 4v7L8.500 23.500a2 2 0 0 0 1.800 3h13.400a2 2 0 0 0 1.800-3L19 11V4' fill='${CREAM}'/><path d='M11.800 18.500h10.400L25.500 24.500a1.500 1.500 0 0 1-1.500 2H10a1.500 1.500 0 0 1-1.500-2Z' fill='#4dab9f' stroke-width='1.200'/><path d='M6 17C3 15 2 11 3 7M28 17c3-2 4-6 3-10M4.500 12c-2 0-3-1-3.500-3M29.500 12c2 0 3-1 3.500-3' stroke-width='1.300'/></g>`);
// Light engraved everywhere, in lines alone, for pictures that never reach the canvas.
const CSS = `@font-face { font-family: Alegreya; font-weight: 800; font-display: swap; src: url(assets/fonts/alegreya-latin-800-normal.woff2) format("woff2"); }\n` + scope('engraving', `
:root{ color-scheme: light; --ink: ${INK}; --plum: #ead9b6; --deep: #ead9b6; --night: #ead9b6; --satin: #ead9b6; --gold: #dfb25c; --teal: #0d6f66; --paper: ${CREAM}; --cloth: ${CREAM}; --card: ${CREAM}; --lilac: #46362a; --lime: #8a2c22; --edge: ${INK}; --thread: ${INK}; --rust: #8a2c22; --pink: #8a2c22; --sheen: none; --hue: ${INK}; --shout: Alegreya, Georgia, serif; --sign: Alegreya, Georgia, serif; --pixel: Barlow, system-ui, sans-serif; --logo: Alegreya, Georgia, serif; --lump: 0; --clay: none; --lift: none; --glow: 0 0 2px ${CREAM}, 0 0 3px ${CREAM}, 0 0 4px ${CREAM}, 0 0 6px ${CREAM}, 0 0 9px ${CREAM}, 0 0 12px ${CREAM}; }
body, #game{ background: #ead9b6 !important; color: var(--ink) !important; }
.go, .button, .chip, #act, #run button, #pestle, #next, #speed, .extra, .move, .choices button, #tray .seed, .lump, .ware, .choice, .reel, .route, .level, .night, .sheet, .round-card, .pane, .way button, .rack, .job, .look, .how, .row:is(button), .pick button, .person, .seat, .coin{ background: none !important; color: var(--ink) !important; border: 9px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; box-shadow: none !important; outline: 0; text-shadow: none !important; -webkit-text-stroke: 0 !important; }
.go, .button, #act, .choices button, #next, .extra, .chip, #speed, .round, #pause{ font-family: var(--shout) !important; font-weight: 800 !important; letter-spacing: .01em !important; }
.chip, .button, .choices button{ padding: 2px 7px !important; }
.go{ padding: 0 6px !important; }
.go:not(.quiet), .button:not(.quiet), #act, .chip.gold, .extra.sig, #next:not(:disabled), .on:is(.lump, .chip, .seed, .coin, .rack, .look), .done:is(.pane, .night, .reel, .route){ border-image-source: ${LABEL(INK, '#e6bd6c')} !important; }
#act.cure, .on:is(.lump, .coin){ border-image-source: ${LABEL(INK, '#9ccfc2')} !important; }
.go:not(.quiet){ position: relative; padding-left: 40px !important; padding-right: 40px !important; }
.go:not(.quiet)|::before{ content: ""; position: absolute; left: 4px; top: 50%; width: 34px; height: 30px; margin-top: -15px; background: ${FLOURISH} 50% / contain no-repeat; }
:is(button, .go, .button):disabled{ border-image-source: ${LABEL('#8d7c62', '#ddcdaa')} !important; color: #574636 !important; }
:is(button, a, .button):focus-visible{ outline: 3px solid #0d6f66 !important; outline-offset: 2px; }
.round, #pause, #jump, #do, #yard button, #slam, #pad #slam{ background: ${CREAM} !important; color: var(--ink) !important; border: 2.5px solid ${INK} !important; border-image: none !important; border-radius: 50% !important; box-shadow: inset 0 0 0 3px ${CREAM}, inset 0 0 0 4px ${INK} !important; font-family: var(--shout) !important; font-weight: 800 !important; }
.move{ border-image-source: ${LABEL(INK, '#f0d9a0')} !important; }
.habit, #list li, .tok{ background: ${CREAM} !important; color: var(--ink) !important; border: 1.5px solid ${INK} !important; border-radius: 0 !important; box-shadow: none !important; }
#slam{ overflow: hidden; }
#slam i, #pestle i, #next > i{ background: repeating-linear-gradient(0deg, #8a2c22 0 1.5px, #0000 1.5px 4px) !important; opacity: .55; }
#slam span, #pestle span, .move b, .move small, .extra{ color: var(--ink) !important; text-shadow: none !important; font-family: var(--shout) !important; }
.move small{ font-family: Barlow, sans-serif !important; }
.money, .shift, .shift small, .money small, #night b, #night small, #tokens, #score, .door b, #sub, #area, .bubble.money{ color: var(--ink) !important; font-family: var(--shout) !important; font-weight: 800 !important; letter-spacing: 0 !important; text-shadow: var(--glow) !important; -webkit-text-stroke: 0 !important; filter: none !important; }
#hud .money, #tokens{ color: #7a2219 !important; }
#hud|::before{ display: none !important; }
#banner, #shout, h1, h2, h3{ font-family: var(--shout) !important; font-weight: 800 !important; color: var(--ink) !important; text-shadow: var(--glow) !important; -webkit-text-stroke: 0 !important; filter: none !important; }
h1{ color: #7a2219 !important; } h1 + h2{ color: var(--ink) !important; }
.bar, .board .bar, #score .bar{ background: ${CREAM} !important; border: 1.5px solid ${INK} !important; outline: 1px solid ${INK}; outline-offset: 1.5px; border-radius: 0 !important; box-shadow: none !important; }
.bar i{ background: repeating-linear-gradient(115deg, ${INK} 0 1.6px, #b05a4a 1.6px 4px) !important; border-radius: 0 !important; box-shadow: none !important; }
.board, .count, #hint, #tip, #tell, #next:is(p, div), .side, #cutin blockquote, .bubble, #talk, #info, .meet, .him, .reveal, .paper, .keys div, .mate, .newlook, #counter{ background: none !important; color: var(--ink) !important; border: 9px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; box-shadow: none !important; outline: 0 !important; text-shadow: none !important; }
.board, .board small, .side header em, #tell small, #tally small{ color: var(--ink) !important; }
.board, .count, #tip, #hint, .side, #tell, .bubble, #next:is(p, div){ padding: 1px 6px !important; }
.bubble.zombie{ border-image-source: ${LABEL(INK, '#cdd89a')} !important; } .bubble.pet{ border-image-source: ${LABEL(INK, '#ecc4b4')} !important; }
.bubble.money{ border-image: none !important; border-color: #0000 !important; }
#tray, #show, #controls{ background: linear-gradient(${INK}, ${INK}) 0 4px / 100% 1px no-repeat, #ead9b6fc !important; border: 0 !important; border-top: 3px solid ${INK} !important; color: var(--ink); box-shadow: none !important; }
@match #tray{ background: none !important; border: 0 !important; }
@fling #tray{ background: none !important; border: 9px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; padding: 0 8px !important; }
#panel.dim{ background: repeating-linear-gradient(174deg, #24180f1c 0 1px, #0000 1px 5px), #efe1c2f5 !important; color: var(--ink) !important; }
.card, .card p, .quote, dl, dt, .label, .cash, .to{ color: var(--ink) !important; text-shadow: none !important; }
dd, .ware em, .card2 em, .choice em, .rack em, .job em, .no{ color: #7a2219 !important; font-family: var(--shout) !important; font-weight: 800 !important; }
.title .card, .title .card p{ text-shadow: var(--glow) !important; color: var(--ink) !important; }
#slam{ clip-path: none !important; }
@runner #slam span{ font-size: 16px !important; }
@swipe .shift{ white-space: nowrap; }
@glide .money{ background: none !important; border: 9px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; padding: 0 4px !important; font-size: 22px !important; text-shadow: none !important; }
@glide .money small, .board small{ font-size: 13px !important; text-shadow: none !important; } @glide .board{ min-width: 0 !important; }
.person .name, .stars{ color: var(--ink) !important; background: ${CREAM}; text-shadow: none !important; left: 0 !important; right: 0 !important; bottom: 0 !important; padding: 1px 0 2px; }
#banner:not(.on){ visibility: hidden; }
// The battle paints its scene with pictures, not a canvas, so it gets the nearest thing in CSS.
@battle #cutin{ background: #efe1c2d9 !important; }
@battle #cutin .band{ background: repeating-linear-gradient(0deg, ${INK} 0 1.2px, #0000 1.2px 9px), linear-gradient(90deg, #ecca85, #e6bfae) !important; border-color: ${INK} !important; outline: 0 !important; }
@battle #cutin cite{ color: #7a2219 !important; font-weight: 800 !important; }
`);
// Title pages keep their painted poster, so the words need paper behind them.
const TITLE = `html[data-restyle="engraving"] .title h1 { font-size: clamp(28px, 10.4vw, 60px) !important; } html[data-restyle="engraving"] .title .card > p:not(.caution) { background: #f1e6c8ee !important; color: #2a1c14 !important; text-shadow: none !important; padding: 6px 10px; border-radius: 4px; }`;
export default {
  id: 'engraving', name: 'Old Apothecary', calm: false, base: 'paper',
  blurb: 'A copper-plate engraving from an old medicine catalogue, tinted by hand.',
  textures: { stock },
  passes: [
    { name: 'gather', scale: .125, frag: GATHER }, { name: 'wide0', scale: .125, frag: WIDE('gather', 'vec2(1,0)') }, { name: 'wide', scale: .125, frag: WIDE('wide0', 'vec2(0,1)') },
    { name: 'dabs', scale: .5, frag: DABS }, { name: 'finea', scale: 1, frag: FINEA }, { name: 'art', scale: 1, frag: ART },
    { name: 'relief0', scale: .25, half: true, frag: RELIEF('art', 'vec2(1,0)') }, { name: 'relief', scale: .25, half: true, frag: RELIEF('relief0', 'vec2(0,1)') },
    { name: 'tone', scale: .5, frag: TONE }, { name: 'tint', scale: .5, frag: TINT }, { name: 'across', scale: 1, frag: ACROSS }, { name: 'along', scale: 1, frag: ALONG }, { name: 'final', frag: FINAL },
  ],
  css: CSS + TITLE,
};
