// Old Apothecary: a hand-tinted copper-plate engraving from a medicine catalogue.
import { sharedCss } from './shared-css.js';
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
const FINEA = `void main(){ vec2 d=texture(uFlow,uv).xy; vec2 n=vec2(-d.y,d.x)*uPx/uRes*.85; vec3 c=texture(uFrame,uv).rgb, s=c; float w=1.; for(int i=-2;i<=2;i++){ if(i==0) continue; vec3 v=texture(uFrame,uv+n*float(i)).rgb, e=v-c; float g=exp(-float(i*i)/3.5-dot(e,e)*50.); s+=v*g; w+=g; } o=vec4(s/w,1); }`;
const ART = `void main(){ vec3 c=texture(finea,uv).rgb, s=c; float w=1.; vec2 t=uPx/uRes, d=texture(uFlow,uv).xy;
  for(int k=0;k<2;k++){ vec2 e0=k==0?d:-d, q=uv+e0*t*1.5; vec2 n=texture(uFlow,q).xy; n=dot(n,e0)<0.?-n:n; for(int i=0;i<2;i++){ vec3 v=texture(finea,q).rgb,e=v-c; float g=1.7*exp(-(i==0?.16:.75)-dot(e,e)*60.); s+=v*g; w+=g; q+=n*t*1.8; } }
  vec3 z=texture(uSmooth,uv).rgb, zh=hsv(z); float who=max(max(smoothstep(.17,.21,zh.x)*(1.-smoothstep(.34,.40,zh.x))*smoothstep(.25,.4,zh.y)*smoothstep(.3,.5,zh.z),teal(z)),smoothstep(.75,.9,luma(z))*(1.-smoothstep(.1,.25,zh.y)));
  float busy=.42*smoothstep(.36,.60,texture(wide,uv).a)*mix(.12,1.,smoothstep(.52,.70,uv.y))*(1.-.6*who); o=vec4(mix(s/w,texture(dabs,uv).rgb,busy),busy); }`;
// A fine burin outline of even weight: difference across the edge, then drawn out along it.
const ACROSS = `void main(){ vec4 f=texture(uFlow,uv); float busy=texture(art,uv).a; vec2 n=vec2(-f.y,f.x)*uPx/uRes; float s=mix(.5,.85,smoothstep(.1,.6,f.a)); float a=0.,b=0.,wa=0.,wb=0.,mid=0.; float z=luma(texture(uSmooth,uv).rgb), hair=0.;
  for(int i=-3;i<=3;i++){ float d=float(i)*.8; vec3 c=texture(art,uv+n*d).rgb; float v=luma(c)*.85+.18*(c.r-c.b)+.1*c.g; if(i==0) mid=v; if(i>-3&&i<3) hair=max(hair,abs(luma(c)-z)*(i==0?1.:.55)); float x=exp(-d*d/(2.*s*s)), y=exp(-d*d/(2.*s*s*2.9)); a+=v*x; wa+=x; b+=v*y; wb+=y; }
  float dif=b/wb-a/wa, plain=1.-.85*smoothstep(.09,.26,hair); vec2 r=n*1.4; float e=f.a-.5*(texture(uFlow,uv+r).a+texture(uFlow,uv-r).a);
  o=vec4(clamp(max(dif*mix(10.,4.,max(busy,smoothstep(.12,.42,texture(wide,uv).a))),smoothstep(.05,.2,e)*.4*(1.-busy))*plain,0.,1.),busy,mid,1); }`;
const ALONG = `void main(){ vec2 t=uPx/uRes; vec4 c=texture(across,uv), f=texture(uFlow,uv); float s=c.r, w=1.; float reach=mix(1.5,22.,smoothstep(.45,.85,f.z));
  for(int k=0;k<2;k++){ vec2 d=k==0?f.xy:-f.xy, q=uv+d*t*1.5; vec2 e=texture(uFlow,q).xy; e=dot(e,d)<0.?-e:e; for(int i=0;i<3;i++){ vec3 v=texture(across,q).rgb; float r=1.7+1.9*float(i), h=v.b-c.b, g=1.9*exp(-r*r/reach-h*h*45.); s+=g*v.r; w+=g; q+=e*t*1.7; } }
  o=vec4(s/w,c.g,0,1); }`;

// A soft picture of the light, used to push the engraved lines so that they wrap round each form.
// Red: the light. Green: how near something white is, so that the ground behind it can be cut darker.
const WHITE = `float white(vec3 c){ vec3 h=hsv(c); float lilac=.10*smoothstep(.66,.70,h.x)*(1.-smoothstep(.90,.95,h.x)); return smoothstep(.78,.90,h.z)*(1.-smoothstep(.05+lilac,.10+lilac*1.6,h.y-uPic*.21*smoothstep(.05,.07,h.x)*(1.-smoothstep(.17,.20,h.x)))); }`;
const RELIEF = (src, d) => `${WHITE} vec2 get(vec2 q){ ${src === 'art' ? 'vec3 c=texture(art,q).rgb; return vec2(luma(c),white(c));' : `return texture(${src},q).rg;`} } void main(){ vec2 t=${d}*1.7*uPx/uRes; vec2 s=vec2(0); float w=0.; for(int i=-7;i<=7;i++){ float g=exp(-float(i*i)/22.); s+=g*get(uv+t*float(i)); w+=g; } o=vec4(s/w,0,1); }`;
// Red: darkness to engrave. Green: which way it is cut. Blue: bare white. Alpha: solid black.
const TONE = `${WHITE} void main(){ vec4 A=texture(art,uv); vec3 c=A.rgb, w=texture(wide,uv).rgb; float L=luma(c), W=luma(w), d=distance(c,w), thing=smoothstep(.08,.36,d); vec3 h=hsv(c); float C=h.y*h.z; float night=(1.-smoothstep(.12,.36,W))*(1.-.75*uPic); L=mix(L,pow(L,.70),night); // night scenes keep some light in them
  float D=1.-smoothstep(.02,.97,L), col=smoothstep(.10,.32,C); D=mix(min(D*.84,mix(.80,.50,col)),D,thing); // wide fields stay open, coloured ones most of all
  vec3 hw=hsv(w); float blue=smoothstep(.54,.57,hw.x)*(1.-smoothstep(.68,.71,hw.x))*smoothstep(.55,.75,hw.y)*smoothstep(.3,.5,hw.z)*(1.-A.a); D=mix(D,mix(.24,D*.9,thing),blue); // a blueprint is mostly bare paper
  D*=mix(1.,.72,smoothstep(.15,.45,C)); D=mix(D,.12+D*.62,A.a*.8);
  D+=clamp((W-L)*.35,-.12,.2);
  float ground=smoothstep(.62,.66,h.x)*(1.-smoothstep(.86,.92,h.x))*smoothstep(.07,.13,h.z)*smoothstep(.35,.5,h.y)*(1.-smoothstep(.22,.36,L))*(1.-.75*uPic); D*=1.-.42*max(ground,night*.62); // after dark a wash and a single set of lines do the work
  float bare=max(white(c),smoothstep(.20,.36,L-W)*smoothstep(.70,.80,L)*(1.-smoothstep(.26,.38,h.y))); vec2 rel=texture(relief,uv).rg; float halo=clamp(rel.g*2.2-.1,0.,1.)*(1.-bare);
  D=max(D,.25*smoothstep(.45,.65,W)*(1.-blue)*(1.-thing)); // a day sky is ruled, so that white is the only bare paper
  D=mix(D,max(D,.42),halo*(1.-night))*(1.-.95*bare);
  float black=(1.-smoothstep(.05,.24,L))*smoothstep(.12,.42,(W-L)/(W+.09))*(1.-.8*A.a)*(1.-smoothstep(.10,.24,C))*(1.-ground); black=max(black,(1.-smoothstep(.09,.17,L))*(1.-night)*(1.-.6*A.a)*(1.-smoothstep(.10,.24,C)));
  // Each kind of surface is cut in its own direction, as an engraver would.
  vec3 k=mix(texture(uSmooth,uv).rgb,texture(dabs,uv).rgb,.7); k=hsv(mix(w,k,smoothstep(.16,.22,distance(k,w)))); float kc=k.y*k.z; float way=.5; if(kc>.15&&k.z>.32&&luma(c)>.26){ way=k.x<.17&&k.x>.055?1.:(k.x<.055||k.x>.70)?0.:.5; }
  o=vec4(clamp(D,0.,1.),mix(way,.5,step(.45,A.a)),bare,black); }`;
// The colourist's washes: a few pots, let down with water over wide places and full strength on things.
const TINT = `void main(){ vec3 c=mix(texture(uSmooth,uv).rgb,texture(dabs,uv).rgb,.6), f=texture(art,uv).rgb, w=texture(wide,uv).rgb; c=mix(c,f,.55*(1.-texture(art,uv).a)); vec3 h=hsv(c); float C=h.y*h.z, W=luma(w), thing=smoothstep(.08,.34,distance(c,w)), day=smoothstep(.38,.62,W);
  float t=max(teal(c),teal(f)); float x=h.x;
  float amt=mix(smoothstep(.05,.34,C)*mix(.42,1.,thing),smoothstep(.03,.24,C)*mix(mix(.46,.72,smoothstep(.17,.215,h.x)),1.,thing),day);
  float green=smoothstep(.17,.215,x)*(1.-smoothstep(.40,.46,x)), ochre=smoothstep(.055,.085,x)*(1.-smoothstep(.17,.215,x)), rose=max(1.-smoothstep(.055,.085,x),smoothstep(.80,.86,x)), mauve=smoothstep(.68,.71,x)*(1.-smoothstep(.80,.86,x)), sky=smoothstep(.44,.5,x)*(1.-smoothstep(.68,.71,x));
  mauve*=mix(.25+.75*thing,1.,day); // purple ground after dark is left bare
  vec3 T=vec3(1); T=mix(T,vec3(.96,.78,.44),ochre*amt*.95); T=mix(T,vec3(.93,.60,.54),rose*amt*.95); T=mix(T,vec3(.76,.62,.78),mauve*amt); T=mix(T,vec3(.68,.79,.44),green*min(1.,amt*1.25)); T=mix(T,vec3(.76,.85,.89),sky*amt*mix(.4,1.,day));
  T=mix(T,vec3(.60,.42,.67),mauve*thing*smoothstep(.45,.7,C));
  float dark=(1.-smoothstep(.12,.36,W))*(1.-smoothstep(.10,.34,luma(c)))*(1.-.7*t); vec3 dusk=vec3(.80,.73,.62); dusk=mix(dusk,vec3(.79,.68,.76),smoothstep(.62,.70,x)*(1.-smoothstep(.93,.97,x))*smoothstep(.02,.08,C)); dusk=mix(dusk,vec3(.70,.76,.72),smoothstep(.40,.48,x)*(1.-smoothstep(.62,.70,x))*smoothstep(.03,.10,C)); T=mix(T,dusk,dark); // night is a wash of its own
  T*=mix(vec3(1),vec3(.955,.95,.93),day*(1.-thing)); T=mix(T,vec3(.30,.74,.69),t*mix(.4,1.,thing)); o=vec4(T,t); }`;
const FINAL = `
// One set of engraved lines. ph counts lines; cover is how much of the gap the ink fills. Widths are true on screen, so nothing turns to mush.
float lines(float ph, float cover, float wob){ float px=min(length(vec2(dFdx(ph),dFdy(ph))),.34); float d=abs(fract(ph)-.5)*2.; float half_=clamp(cover,0.,1.); return smoothstep(-1.,1.,(half_-(1.-d))/(px*1.3+1e-4))*smoothstep(.02,.09,cover+wob); }
void main(){ vec2 px=gl_FragCoord.xy/uPx; vec4 st=texture(stock,px/256.); px+=vec2(uScroll.x,-uScroll.y); vec4 t=texture(tone,uv); float D=t.r; float B=texture(relief,uv).r;
  float sway=noise(px/70.)*1.6;
  const float GAP=3.4;
  float a=(px.y*.985+px.x*.17)/GAP+B*3.5+sway, b=(px.x*.80-px.y*.60)/(GAP*1.06)+B*2.5+sway, c=(px.x*.52+px.y*.855)/(GAP*1.1)-B*2.;
  if(t.g<.25) a=(px.y*.90-px.x*.44)/GAP+B*3.5+sway; else if(t.g>.75) a=(px.y*.42+px.x*.91)/GAP+B*3.+sway;
  D*=1.+(noise(px/95.+3.)-.5)*.18*(1.-smoothstep(.85,1.,D)); // the plate wears unevenly
  float wob=(noise(px/3.)-.5)*.05;
  float ink=lines(a,smoothstep(.10,.95,D)*.74+wob*step(.1,D),wob);
  ink=max(ink,lines(b,smoothstep(.50,1.,D)*.58,wob)); ink=max(ink,lines(c,smoothstep(.80,1.05,D)*.42,wob));
  ink=max(ink,smoothstep(.35,.6,t.a));
  vec2 al=texture(along,uv).rg; float edge=smoothstep(.17,.26,al.r)*mix(1.,.7,al.g);
  vec4 A=texture(art,uv); float sm=luma(texture(uSmooth,uv).rgb), la=luma(A.rgb); float fine=smoothstep(.08,.22,sm-la)*(1.-smoothstep(.50,.78,la))*(1.-A.a); float lit=smoothstep(.08,.24,la-sm)*(1.-A.a);
  vec3 hw=hsv(texture(wide,uv).rgb); float blue=smoothstep(.54,.57,hw.x)*(1.-smoothstep(.68,.71,hw.x))*smoothstep(.55,.75,hw.y)*smoothstep(.3,.5,hw.z);
  ink=max(ink*(1.-.9*lit*(1.-blue)),max(edge*(1.-lit),max(fine,lit*blue)));
  vec2 off=vec2(.9,-.7)*uPx/uRes; vec4 T=texture(tint,uv+off); // the colourist never quite met the line
  vec3 paper=vec3(.945,.895,.775)*(1.+(st.r-.5)*vec3(.10,.15,.26)+(st.g-.5)*.05); float chalk=max(t.b,.65*lit*(1.-blue)); paper=mix(paper,vec3(1.,.988,.95),chalk);
  vec3 col=paper*mix(T.rgb,vec3(1),chalk)*(1.+(noise(px/22.)-.5)*.06*(1.-luma(T.rgb))*4.);
  col=mix(col,vec3(.135,.095,.075),ink*(.93+(st.g-.5)*.25));
  if(uPic>.5){ vec2 r=1.1*uPx/uRes; float m=min(min(texture(uMask,uv+vec2(r.x,0)).a,texture(uMask,uv-vec2(r.x,0)).a),min(texture(uMask,uv+vec2(0,r.y)).a,texture(uMask,uv-vec2(0,r.y)).a)); col=mix(vec3(.135,.095,.075),col,smoothstep(.3,.7,m)); } // a cut-out keeps its outline
  o=vec4(col,1); }`;
const PLAIN = ':not(.howto, .howto *, .styles, .styles *)'; // these two dialogs look the same in every style
const scope = (id, rules) => rules.trim().split('\n').filter((l) => l.trim() && !l.trim().startsWith('//')).map((l) => { const i = l.indexOf('{'), [sel, pseudo = ''] = l.slice(0, i).trim().split('|'); return `html[data-restyle="${id}"]${sel.startsWith('@') ? '[data-game="' + sel.slice(1).split(' ')[0] + '"] :is(' + sel.slice(sel.indexOf(' ') + 1) + ')' + PLAIN : sel === ':root' ? '' : ` :is(${sel})${PLAIN}`}${pseudo} ${l.slice(i)}`; }).join('\n');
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
#none, :is(button, .go, .button):disabled{ border-image-source: ${LABEL('#8d7c62', '#ddcdaa')} !important; color: #574636 !important; }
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
// Title pages: the poster fades into the paper it is printed on.
.title{ background-image: linear-gradient(#ead9b600 34%, #ead9b6f5 64%), var(--poster, none) !important; }
@siege .title{ background-color: #ead9b6 !important; }
@match .title{ background-color: #ead9b6 !important; }
@garden .title{ background-color: #ead9b6 !important; }
@chase .title{ background-color: #ead9b6 !important; }
@stealth .title{ background-color: #ead9b6 !important; }
@platform .title{ background-color: #ead9b6 !important; }
@tower .title{ background-color: #ead9b6 !important; }
@league .title{ background-color: #ead9b6 !important; }
@swipe .title{ background-image: linear-gradient(#ead9b600 40%, #ead9b6f5 72%) !important; }
@fling .title{ background-image: linear-gradient(#ead9b600 34%, #ead9b6f5 66%) !important; }
@runner .title{ background-image: linear-gradient(#ead9b600 40%, #ead9b6f5 72%) !important; }
@glide .title{ background-image: linear-gradient(#ead9b600 42%, #ead9b6f5 72%) !important; }
@index .title, .title.bench{ background: #ead9b6 url(assets/town/vista.webp) 50% 40% / cover no-repeat !important; }
@battle .title{ background: #ead9b6 url(assets/battle/title.webp) 50% 30% / cover no-repeat !important; }
@index .title .front{ background: linear-gradient(#ead9b6d9, #ead9b600 24%, #ead9b600 58%, #ead9b6f0 84%) !important; }
@battle .title .foot{ background: linear-gradient(#ead9b600, #ead9b6f5 24%) !important; }
.title :is(h1, h2){ text-shadow: var(--glow), var(--glow) !important; }
.stuck{ background: linear-gradient(#ead9b600, #efe1c2 30%) !important; }
// Town: cards, map, art styles, racks.
@index #panel:not(.title){ background: #cdb98fd9 !important; }
@index .card:not(.front){ background: none !important; border: 14px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; padding: 10px 8px !important; }
.room, #map, #talk > canvas{ border: 2px solid ${INK} !important; border-radius: 0 !important; outline: 1px solid ${INK}; outline-offset: 2px; }
#map, .room, #talk > canvas, .rack canvas, .coin canvas, .him canvas, .meet canvas{ filter: sepia(.55) saturate(.8) contrast(1.05) !important; }
.room, #talk > canvas{ background: #e3cfa3 !important; }
.pin{ background: ${CREAM} !important; color: ${INK} !important; border: 1.5px solid ${INK} !important; border-radius: 0 !important; font-family: var(--shout) !important; }
.pin.open{ background: #e6bd6c !important; }
.me{ background: #8a2c22 !important; border-color: ${CREAM} !important; box-shadow: 0 0 0 2px ${INK} !important; border-radius: 50% !important; }
.upgrade{ border-top: 1px solid ${INK} !important; }
.pips i{ background: none !important; border: 1.5px solid ${INK} !important; border-radius: 50% !important; }
.pips i.on{ background: #1f8379 !important; }
.look{ padding: 0 0 4px !important; }
.look img{ width: 100% !important; }
#talk > i{ background: #8a2c22 !important; }
#talk b, .look em, .job em, .pips, #look-news{ color: #7a2219 !important; }
#stick{ background: #f5ead066 !important; border: 2px solid ${INK} !important; } 
#stick i{ background: ${CREAM} !important; border: 2px solid ${INK} !important; }
// The super move: his flask, then a plate of his own.
#legend-go .glass{ fill: #f5ead0e6 !important; }
#legend-go .dose, #legend-go.full .dose{ fill: #2f9c8e !important; }
#legend-go .rim, #legend-go.full .rim{ stroke: ${INK} !important; }
#legend-go{ filter: drop-shadow(0 0 2px ${CREAM}) drop-shadow(0 0 2px ${CREAM}) !important; opacity: 1 !important; }
#legend{ --l-ink: ${INK} !important; --l-colour: ${INK} !important; --l-edge: ${INK} !important; --l-font: Alegreya, Georgia, serif !important; --l-case: none !important; --l-tilt: 0deg !important; --l-back: repeating-linear-gradient(0deg, #24180f2e 0 1px, #0000 1px 4px), radial-gradient(#f5ead0 30%, #dcc597) !important; --l-slab: repeating-linear-gradient(0deg, #24180f 0 1.1px, #0000 1.1px 4px), linear-gradient(90deg, #d9a49a, #ecca85 50%, #9cc7b8) !important; --l-lines: repeating-linear-gradient(90deg, #0000 0 60px, #f5ead0 60px 64px, #0000 64px 150px, #f5ead0 150px 153px) !important; }
#legend|::after{ display: none !important; }
#legend .veil|::after{ display: none !important; }
#legend .slab|::before{ display: none !important; }
#legend .slab|::after{ content: "" !important; position: absolute !important; inset: 4px 0 !important; width: auto !important; height: auto !important; border: 0 solid ${INK} !important; border-width: 1px 0 !important; border-radius: 0 !important; background: none !important; box-shadow: none !important; clip-path: none !important; display: block !important; }
#legend .slab{ inset: 22% -4% auto !important; height: 46% !important; background: var(--l-slab) !important; border: 0 solid ${INK} !important; border-width: 5px 0 !important; border-radius: 0 !important; box-shadow: none !important; clip-path: none !important; -webkit-mask: none !important; mask: none !important; }
#legend .slab img{ filter: none !important; -webkit-mask: none !important; mask: none !important; border-radius: 0 !important; }
#legend .line{ top: 9% !important; font: 800 clamp(22px, 6vw, 36px)/1.15 Alegreya, Georgia, serif !important; color: ${INK} !important; text-shadow: var(--glow) !important; -webkit-text-stroke: 0 !important; filter: none !important; }
#legend .name{ background: none !important; border: 0 !important; font: 800 clamp(40px, 12vw, 104px)/1 Alegreya, Georgia, serif !important; color: #7a2219 !important; text-shadow: var(--glow), var(--glow) !important; text-transform: none !important; filter: none !important; transform: none !important; }
#legend .name span{ background: none !important; border: 0 !important; box-shadow: none !important; outline: 0 !important; color: inherit !important; padding: 0 .06em !important; -webkit-text-stroke: 0 !important; text-shadow: inherit !important; rotate: none !important; }
#legend .name span:nth-child(3){ color: #0b5f57 !important; }
#legend .line{ bottom: auto !important; left: 0 !important; right: 0 !important; width: auto !important; margin: 0 !important; padding: 0 16px !important; background: none !important; border: 0 !important; box-shadow: none !important; transform: none !important; text-align: center !important; }
@stealth #legend .slab i{ display: none !important; }
@fling #legend .slab i{ display: none !important; }
@match #legend .slab i{ display: none !important; }
@match #legend .slab{ width: auto !important; overflow: hidden !important; }
@league #legend{ --l-y: 62% !important; }
#legend .name{ bottom: 11% !important; }
@runner #legend .slab i{ display: none !important; }
@match #legend .slab img{ left: 0 !important; top: -2% !important; width: 100% !important; clip-path: none !important; }
@battle #legend .slab img{ left: 50% !important; top: 3% !important; height: 200% !important; transform: translate(-75%, 0) !important; animation: none !important; }
@chase #legend .slab img{ filter: sepia(.55) saturate(.8) contrast(1.05) !important; }
@runner #legend .slab img{ filter: sepia(.6) contrast(1.1) !important; }
// Between rounds.
.blisters{ background: #dcc597 !important; border: 1.5px solid ${INK}; border-radius: 0 !important; box-shadow: none !important; }
.blisters.two{ box-shadow: 3px 3px 0 #8d7c62 !important; }
.blisters:is(.three, .four){ box-shadow: 3px 3px 0 #8d7c62, 6px 6px 0 #46362a !important; }
.blisters i:not(.gone, .none){ background: radial-gradient(circle at 36% 32%, ${CREAM} 0 16%, #2f9c8e 20% 72%, ${INK} 76%) !important; }
.blisters i.gone{ background: radial-gradient(circle, #0000 0 62%, #8d7c62 66%) !important; }
.grit i{ background: none !important; border: 1px solid ${INK} !important; border-radius: 0 !important; }
.grit i.on{ background: #d99a34 !important; }
@collection .badge|::before{ display: none !important; }
@collection .how{ border: 0 !important; border-image: none !important; padding: 0 !important; }
@collection .go:not(.quiet){ padding-left: 44px !important; padding-right: 12px !important; }
@collection dialog|::backdrop{ background: #24180fcc !important; }
@chase .go{ font-size: 21px !important; }
.clean, .perfect{ outline: 3px solid #0d8a7d !important; outline-offset: 1px; }
#tip b{ color: #7a2219 !important; }
@fling #tray b{ color: #7a2219 !important; }
@stealth .money small i{ border: 0 !important; background: #8a2c22 !important; }
@stealth .money small i.gone{ background: #24180f40 !important; }
.seed b{ background: ${CREAM} !important; color: #7a2219 !important; font-family: var(--shout) !important; }
.money, .shift, #hud .money{ background: #f5ead0eb !important; border: 1.5px solid ${INK} !important; padding: 4px 8px !important; justify-self: start; text-shadow: none !important; }
.money{ color: #7a2219 !important; }
.money small, .shift small{ text-shadow: none !important; }
.money small:empty, .money small|:not(:has(*)):empty{ display: none !important; }
.shift{ justify-self: stretch; }
@league #hud{ background: #f5ead0f5 !important; border-bottom: 3px double ${INK}; }
@league #hud *{ text-shadow: none !important; }
@league .modes a{ padding-top: 8px !important; }
@glide #none, .him{ background: center top / contain no-repeat var(--him) !important; border: 0 !important; border-image: none !important; }
@index .title p, #stats{ background: #f1e6c8ee !important; color: ${INK} !important; border-radius: 0 !important; box-shadow: none !important; text-shadow: none !important; }
@glide #panel.dim .card{ background: none !important; border: 14px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; box-shadow: none !important; padding: 8px !important; }
h1 small{ color: ${INK} !important; }
#panel .row, .way{ color: ${INK} !important; }
#panel .row *, .way, .way *, .mate *, .level b, .card2 *, .lump *, .reel *, .route small, .keys b, .night small, .sheet small, .stamps i{ text-shadow: none !important; -webkit-text-stroke: 0 !important; }
#panel .row :is(b, span, .end), .mate :is(b, span), .night small, .sheet small, .route small, .reel small, .level{ color: ${INK} !important; }
.keys b, .level b, .meet b, .him b, .reveal b, .route b, .sheet em, .night em, .no, .cash, .card .to{ color: #7a2219 !important; background: none !important; }
.night:not(.long), .pane:not(.long){ border-radius: 0 !important; }
.badges:is(div, span) i, .stamps i, .earned li i, .marks i, #scripts i{ border: 1.5px solid ${INK} !important; background: none !important; box-shadow: none !important; }
.badges:is(div, span) i.on, .earned li.on i, #scripts i.on{ background: #d99a34 !important; }
.marks i.on{ background: linear-gradient(90deg, #2f9c8e 50%, ${CREAM} 50%) !important; }
.stamps i{ color: ${INK} !important; border-radius: 0 !important; }
.stamps i.got{ background: #0d6f66 !important; color: #fff !important; }
.needs li{ background: #0d6f66 !important; color: #fff !important; }
.earned li{ opacity: 1 !important; color: #574636 !important; } 
.earned li.on{ color: ${INK} !important; }
.label, .quote, #panel p, #panel dt, .card p.label{ color: ${INK} !important; }
#hinges i, #stilts i, .money small i, #licence i{ border: 1.5px solid ${INK} !important; box-shadow: none !important; }
#hinges i:not(.gone, .brace), #licence i:not(.gone){ background: #3aa596 !important; }
#hinges i.gone, #licence i.gone{ background: ${CREAM} !important; opacity: 1 !important; }
#sub, .bubble{ font-weight: 700 !important; }
#pad button:not(.x){ background-color: #f5ead0e0 !important; color: ${INK} !important; border-color: ${INK} !important; }
#pad button.on{ background-color: #e6bd6c !important; }
#counter .down, #counter .purse .coin{ background: #e3cfa3 !important; color: ${INK} !important; }
#counter .down span{ color: #7a2219 !important; }
// The staff room: the catalogue itself, a page for each cupboard.
@collection *{ --night: #ead9b6; --wall: #dcc79c; --wood: ${INK}; --cream: ${CREAM}; --brass: #7a2219; --coral: #8a2c22; --dim: #57442f; --show: Alegreya, Georgia, serif; }
body:is([data-game="collection"] *){ background: #ead9b6 !important; }
@collection .lead, small, .label p, .script p, .badge small, .cup small, .cup b, .kind{ color: #4a3828 !important; }
@collection #cash, #out{ color: #7a2219 !important; font-family: var(--shout); font-weight: 800; }
@collection #doors{ background: ${CREAM} !important; border-top: 3px solid ${INK} !important; box-shadow: inset 0 3px 0 ${CREAM}, inset 0 4px 0 ${INK} !important; }
@collection #doors a{ color: ${INK} !important; font-family: var(--shout); font-weight: 800; font-size: 18px; }
@collection #doors a + a{ border-left: 1px solid ${INK}; }
@collection #doors a[aria-current="page"]{ background: #e6bd6c !important; box-shadow: inset 0 3px 0 #e6bd6c, inset 0 4px 0 ${INK}; }
@collection #news{ background: ${CREAM} !important; color: ${INK} !important; border: 9px solid ${INK} !important; border-image: ${LABEL(INK, '#cfe3d3')} 18 fill stretch !important; border-radius: 0 !important; box-shadow: none !important; padding: 4px 10px !important; }
@collection .script, .badge, .card, dialog{ background: none !important; color: ${INK} !important; border: 14px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; box-shadow: none !important; }
@collection .script, .badge{ padding: 6px 8px 8px !important; }
@collection .card, dialog{ padding: 10px !important; }
@collection .card{ border-image-source: ${LABEL(INK, '#cfe3d3')} !important; }
@collection .badge.leads{ border-image-source: ${LABEL(INK, '#f0d9a0')} !important; }
@collection .badge.locked{ border-image-source: ${LABEL('#8d7c62', '#e3d3ae')} !important; }
@collection .script > header{ border-bottom: 1px solid ${INK} !important; }
@collection .script > header b, .badge .kind{ color: #0b5f57 !important; font-family: var(--shout); }
@collection .script .filled{ color: #8a2c22 !important; border: 3px double #8a2c22 !important; border-radius: 0 !important; font-family: var(--shout) !important; }
@collection .card li{ border: 1.5px dashed ${INK} !important; color: ${INK} !important; }
@collection .card li.on{ border: 0 !important; color: transparent !important; }
@collection .new{ background: #8a2c22 !important; color: #fff !important; border-radius: 0 !important; }
@collection #doors .fresh|::after{ background: #8a2c22 !important; }
@collection .stage{ background: repeating-linear-gradient(0deg, #24180f38 0 1px, #0000 1px 4px), radial-gradient(ellipse at 50% 55%, #f5ead0 20%, #d9c294 75%) !important; border: 0 solid ${INK}; border-width: 2px 0; }
@collection .stage|::before{ background: radial-gradient(ellipse 40% 5% at 50% 95%, #24180f99, #0000) !important; }
@collection .stage img{ filter: none !important; }
@collection .stage.locked img{ filter: grayscale(1) contrast(.6) brightness(.8) !important; }
@collection .turn{ background: ${CREAM} !important; color: ${INK} !important; border: 2px solid ${INK} !important; border-radius: 0 !important; }
@collection .rail button{ background: linear-gradient(#f5ead0, #dcc597) !important; border: 2px solid ${INK} !important; border-radius: 0 !important; }
@collection .rail [aria-pressed="true"]{ box-shadow: 0 0 0 2px ${CREAM}, 0 0 0 5px #8a2c22 !important; }
@collection .rail .locked i, .badge.locked .mug, .cup.locked i{ filter: grayscale(1) contrast(.45) brightness(.85) opacity(.75) !important; }
@collection .badge|::before{ background: ${INK} !important; border-radius: 0 !important; height: 5px !important; }
@collection .jobs button{ border: 1.5px solid ${INK} !important; border-radius: 0 !important; color: ${INK} !important; background: none !important; }
@collection .jobs [aria-pressed="true"]{ background: #0d6f66 !important; color: #fff !important; }
@collection .shelf{ background: repeating-linear-gradient(0deg, #24180f22 0 1px, #0000 1px 4px), #e3cfa3 !important; border-radius: 0 !important; box-shadow: 0 0 0 2px ${INK}, 0 0 0 5px ${CREAM}, 0 0 0 6px ${INK} !important; }
@collection .cup b{ border-top: 3px double ${INK} !important; color: ${INK} !important; }
@collection dialog li{ background: #e3cfa3 !important; border-radius: 0 !important; }
@collection dialog li.on small{ color: #0b5f57 !important; }
@collection .bar i{ background: repeating-linear-gradient(115deg, ${INK} 0 1.6px, #3aa596 1.6px 4px) !important; }
`);
// Title pages keep their painted poster, so the words need paper behind them.
const TITLE = `html[data-restyle="engraving"] .title h1 { font-size: clamp(28px, 10.4vw, 60px) !important; } html[data-restyle="engraving"] .title .card > p:not(.caution) { background: #f1e6c8ee !important; color: #2a1c14 !important; text-shadow: none !important; padding: 6px 10px; border-radius: 4px; }`;
// On a wide screen the poster stands to the left and the words get a card of their own.
const WIDE_CSS = `@media (min-width: 700px) {\n${scope('engraving', `
@match .title{ background-image: none !important; }
@chase .title{ background-image: none !important; }
@match .title .card{ background: none !important; border: 14px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; }
@chase .title .card{ background: none !important; border: 14px solid ${INK} !important; border-image: ${LABEL(INK, CREAM)} 18 fill stretch !important; border-radius: 0 !important; }
`)}\n}\n@media (min-aspect-ratio: 1/1) {\n${scope('engraving', `
@tower .title{ background-image: linear-gradient(90deg, #ead9b600 42%, #ead9b6 58%), var(--poster) !important; }
@league .title{ background-image: linear-gradient(90deg, #ead9b600 24%, #ead9b6 47%), var(--poster) !important; }
@glide .title{ background-image: linear-gradient(90deg, #ead9b600 40%, #ead9b6f5 72%) !important; }
`)}\n}`;
const PAINTS = { paper: '#f5ead0', ink: '#24180f', line: '#24180f', soft: '#ead4a2', glow: '#ecca85', onGlow: '#24180f', red: '#7a2219', teal: '#0d6f66', font: 'Alegreya, Georgia, serif', weight: 800, round: '0', shade: 'inset 0 0 0 3px #f5ead0, inset 0 0 0 4px #24180f', wall: 'repeating-linear-gradient(0deg, #24180f24 0 1px, #0000 1px 4px), #ead9b6' };
export default {
  id: 'engraving', name: 'Old Apothecary', calm: false, base: 'paper', ground: '#b9ae98',
  blurb: 'A copper-plate engraving from an old medicine catalogue, tinted by hand.',
  textures: { stock },
  passes: [
    { name: 'gather', scale: .125, frag: GATHER }, { name: 'wide0', scale: .125, frag: WIDE('gather', 'vec2(1,0)') }, { name: 'wide', scale: .125, frag: WIDE('wide0', 'vec2(0,1)') },
    { name: 'dabs', scale: .4, frag: DABS }, { name: 'finea', scale: 1, frag: FINEA }, { name: 'art', scale: 1, frag: ART },
    { name: 'relief0', scale: .25, half: true, frag: RELIEF('art', 'vec2(1,0)') }, { name: 'relief', scale: .25, half: true, frag: RELIEF('relief0', 'vec2(0,1)') },
    { name: 'tone', scale: .5, frag: TONE }, { name: 'tint', scale: .5, frag: TINT }, { name: 'across', scale: 1, frag: ACROSS }, { name: 'along', scale: 1, frag: ALONG }, { name: 'final', frag: FINAL },
  ],
  css: CSS + TITLE + WIDE_CSS + sharedCss('engraving', PAINTS),
};
