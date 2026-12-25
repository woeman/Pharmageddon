// Hanji Ink: mineral pigment and brush line on warm mulberry paper.
import { sharedCss } from './shared-css.js';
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
// The direction of a form, not blended between neighbours: two that point opposite ways would blend to nothing and nick the line.
const NEAR = `vec4 flow(vec2 q){ vec2 s=vec2(textureSize(uFlow,0)); return texture(uFlow,(floor(q*s)+.5)/s); }\n`;
// Neighbourhood colour, about 40 CSS pixels wide: tells a big field (thin wash) from a thing (full pigment). Alpha: how busy it is.
const GATHER = `void main(){ vec2 t=1.6*uPx/uRes; vec4 s=vec4(0); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=uv+(vec2(x,y)-1.5)*t; vec3 m=texture(uSmooth,q).rgb; s+=vec4(m,min(1.,3.*distance(texture(uFrame,q).rgb,m))); } o=s/16.; }`;
// The same neighbourhood counted another way. Red: how much is dark. Green: how much is white cloth, so there is a person here. Blue: how colourful.
const COUNT = `void main(){ vec2 t=1.6*uPx/uRes; vec4 s=vec4(0); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec3 c=texture(uFrame,uv+(vec2(x,y)-1.5)*t).rgb, h=hsv(c); float C=h.y*h.z; s+=vec4(1.-smoothstep(.28,.46,h.z),max(smoothstep(.74,.88,h.z)*(1.-smoothstep(.10,.20,h.y)),.7*teal(c)),C,1); } o=s/16.; }`;
// How dark the picture is as a whole: a night scene is painted as a pale blue evening.
// Alpha: how see-through a still picture is, which tells a cut-out person or pet from a poster.
const MOOD = `void main(){ vec4 s=vec4(0); for(int y=0;y<4;y++) for(int x=0;x<4;x++) { vec2 q=(vec2(x,y)+.5)/4.; s+=vec4(texture(count,q).rgb,uPic*step(texture(uMask,q).a,.1)); } o=s/16.; }`;
const WIDE = (src, d, step = 4) => `void main(){ vec2 t=${d}*${step.toFixed(1)}*uPx/uRes; vec4 s=vec4(0); float w=0.; for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/28.); s+=g*texture(${src},uv+t*float(i)); w+=g; } o=s/w; }`;
// Rounded dabs laid along the form, for leaves, clouds and other busy places.
const DABS = NEAR + `void main(){ vec4 f=flow(uv); vec2 d=f.xy; float A=f.z*.8; float ra=4.2*(1.+A), rb=4.2/(1.+A); vec2 t=uPx/uRes; vec4 m[8]; vec3 q2[8]; for(int k=0;k<8;k++){ m[k]=vec4(0); q2[k]=vec3(0); }
  for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ vec2 v=vec2(x,y)/3.; float r2=dot(v,v); if(r2>1.15) continue; vec2 off=(d*v.x*ra+vec2(-d.y,d.x)*v.y*rb)*t; vec3 c=texture(uSmooth,uv+off).rgb; float g=exp(-1.6*r2); float an=atan(v.y,v.x);
    for(int k=0;k<8;k++){ float w=r2<.01?.125:max(0.,cos(an-float(k)*.7854)); w=w*w*g; m[k]+=vec4(c*w,w); q2[k]+=c*c*w; } }
  vec4 s=vec4(0); for(int k=0;k<8;k++){ vec3 a=m[k].rgb/m[k].w; vec3 v=abs(q2[k]/m[k].w-a*a); float w=1./(1.+pow(1100.*(v.r+v.g+v.b),4.)); s+=vec4(a*w,w); } o=vec4(s.rgb/s.w,1); }`;
// Fine smoothing that keeps faces and the artist's own lines: first across the form, then along it.
const FINEA = NEAR + `void main(){ vec2 d=flow(uv).xy; vec2 n=vec2(-d.y,d.x)*uPx/uRes*.8; vec3 c=texture(uFrame,uv).rgb, s=c; float w=1.; for(int i=1;i<=2;i++) for(int k=-1;k<=1;k+=2){ vec3 v=texture(uFrame,uv+n*float(i*k)).rgb, e=v-c; float g=exp(-float(i*i)/4.-dot(e,e)*50.); s+=v*g; w+=g; } o=vec4(s/w,1); }`;
const ART = NEAR + `void main(){ vec3 c=texture(finea,uv).rgb, s=c; float w=1.; vec2 d0=flow(uv).xy;
  for(int k=0;k<2;k++){ vec2 q=uv,d=k==0?d0:-d0; for(int i=1;i<=3;i++){ q+=d*1.3*uPx/uRes; vec3 v=texture(finea,q).rgb,e=v-c; float g=exp(-float(i*i)/8.-dot(e,e)*60.); s+=v*g; w+=g; if(i<3){ vec2 n=flow(q).xy; d=dot(n,d)<0.?-n:n; } } }
  vec3 z=texture(uSmooth,uv).rgb, zh=hsv(z), n=texture(count,uv).rgb; float who=max(max(smoothstep(.17,.21,zh.x)*(1.-smoothstep(.30,.35,zh.x))*smoothstep(.25,.4,zh.y)*smoothstep(.3,.5,zh.z)*smoothstep(.0,.06,n.g),teal(z)),smoothstep(.03,.09,n.g));
  float busy=smoothstep(.30,.52,texture(wide,uv).a)*(1.-who)*(1.-.65*uPic); vec3 far=mix(texture(dabs,uv).rgb,texture(wide,uv).rgb,.15); o=vec4(mix(s/w,far,busy*.6),busy); }`;
const PIG = `
const vec3 CINNABAR=vec3(.86,.38,.24), OCHRE=vec3(.90,.67,.29), MOSS=vec3(.45,.59,.25), MALACHITE=vec3(.33,.57,.38), AZURITE=vec3(.22,.41,.63), VIOLET=vec3(.55,.40,.64), PEONY=vec3(.86,.43,.48), TEAL=vec3(.02,.55,.51), INK=vec3(.15,.14,.15);
vec3 pigment(float h){ // hue goes to the nearest pot of paint, with short blends between
  vec3 c=CINNABAR; c=mix(c,OCHRE,smoothstep(.065,.11,h)); c=mix(c,MOSS,smoothstep(.155,.195,h)); c=mix(c,MALACHITE,smoothstep(.29,.36,h)); c=mix(c,AZURITE,smoothstep(.43,.50,h)); c=mix(c,VIOLET,smoothstep(.66,.72,h)); c=mix(c,PEONY,smoothstep(.83,.88,h)); return mix(c,CINNABAR,smoothstep(.95,.985,h)); }
void main(){ vec4 A=texture(art,uv); vec3 c=A.rgb, w=texture(wide,uv).rgb, n=texture(count,uv).rgb; vec3 k=mix(texture(uSmooth,uv).rgb,texture(dabs,uv).rgb,.5); // line and tone from the fine picture, colour from the simple one
  vec3 hc=hsv(c), hk=hsv(k); float tc=teal(c); k=mix(k,c,max(tc,smoothstep(.22,.42,hc.y*hc.z-hk.y*hk.z)));
  vec3 h=hsv(k); float L=luma(c), W=luma(w), Lk=luma(k), C=h.y*h.z, far=A.a, d=distance(c,w), med=teal(k);
  float deep=(1.-smoothstep(.18,.36,L))*smoothstep(.04,.15,n.r)*smoothstep(.05,.16,C); // a wide dark coloured ground
  float thing=smoothstep(.08,.36,max(d,distance(k,w)))*(1.-.9*deep); thing=max(thing,mix(.5*uPic,.95,smoothstep(.1,.3,texture(mood,vec2(.5)).a))); float who=smoothstep(.03,.09,n.g), night=smoothstep(.50,.68,texture(mood,vec2(.5)).r)*(1.-uPic);
  // How thickly the paint goes on. Pale colours in the picture still get real pigment here.
  float amt=smoothstep(.015,.40,C+.12*h.y*h.y); amt=pow(amt,.62)*mix(mix(.55,.36,smoothstep(.15,.40,C)),.98,thing)*mix(1.,.66,smoothstep(.55,.95,Lk)*(1.-thing));
  float cream=smoothstep(.03,.06,h.x)*(1.-smoothstep(.16,.19,h.x))*(1.-smoothstep(.16,.30,C))*smoothstep(.55,.75,Lk); amt*=1.-.72*cream;
  amt=max(amt*mix(1.,.62,far),med*mix(.55,1.,thing));
  vec3 p=mix(pigment(h.x),TEAL,med);
  // A wide red area thins to apricot, so skies and suns stay quiet and only small things are truly red.
  vec3 hw=hsv(w); float reds=max(1.-smoothstep(.05,.09,hw.x),smoothstep(.93,.96,hw.x))*smoothstep(.28,.55,hw.y*hw.z)*max(1.-smoothstep(.06,.10,h.x),smoothstep(.93,.96,h.x)); p=mix(p,vec3(.95,.70,.48),reds*.8*(1.-smoothstep(.1,.3,texture(mood,vec2(.5)).a)));
  p=mix(p,AZURITE,med*(1.-smoothstep(.40,.58,h.z))*.6);
  // Darkness. A small black thing is ink; a wide dark field is only a thin wash, blue as evening.
  float grey=1.-smoothstep(.05,.16,C), dark=1.-smoothstep(.10,.50,L), few=max(1.-smoothstep(.46,.69,n.r),max(who*(1.-night),uPic)); // in a still, black hair and cloth stay black however close he stands
  float ink=dark*few*mix(1.,mix(.45*thing,.75,uPic),1.-grey)*mix(1.,.4,far);
  float field=(1.-smoothstep(.12,.62,L))*(1.-few)*grey;
  vec3 T=mix(vec3(1),p,amt*mix(1.,.62,deep));
  T*=mix(vec3(1),p*p*1.25+.1,(1.-grey)*dark*few*thing*(1.-deep)*.75*amt);
  T*=mix(vec3(1),INK,ink*.93*(1.-.8*med));
  T*=mix(vec3(1),vec3(.72,.79,.83),field);
  // Plain grey ground: a cool stone wash, so that white cloth shows against it.
  T*=mix(vec3(1),vec3(.80,.82,.84),grey*smoothstep(.40,.52,L)*(1.-smoothstep(.72,.86,L))*(1.-dark)*(1.-ink));
  // Lamplight on a dark floor is ochre.
  float lamp=grey*smoothstep(.22,.34,L)*(1.-smoothstep(.74,.86,L))*night*smoothstep(.2,.4,n.r)*(1.-smoothstep(.06,.14,n.b)); T=mix(T,mix(vec3(1),vec3(.93,.74,.40),.85)*mix(.86,1.,smoothstep(.3,.6,L)),lamp);
  float skin=smoothstep(.02,.04,h.x)*(1.-smoothstep(.085,.11,h.x))*smoothstep(.45,.6,Lk)*(1.-smoothstep(.55,.75,h.y))*max(who,uPic);
  T=mix(T,mix(T,vec3(.99,.80,.66),.55)*mix(1.,.9,ink),skin*thing);
  float hair=smoothstep(.07,.24,L-luma(texture(uSmooth,uv).rgb))*(1.-smoothstep(.22,.42,W))*(1.-far); T*=mix(vec3(1),vec3(.2,.19,.2),hair*.92);
  T=mix(T,vec3(1),far*.27);
  float white=(1.-hair)*(1.-lamp)*smoothstep(.68,.86,L)*(1.-smoothstep(.10,.26,hc.y))*smoothstep(.05,.20,d)*(1.-.8*far);
  white=max(white,night*who*smoothstep(.50,.64,L)*smoothstep(.04,.08,C)*(1.-smoothstep(.34,.46,hc.y))*(1.-med)); // his coat by moonlight
  o=vec4(T,white); }`;
// Brush line: difference across the edge, then drawn out along it so that strokes join up.
// The brush is held at a slant, so a stroke swells one way and thins the other: it stays with the drawing as things move.
const ACROSS = NEAR + `float g(vec2 q){ vec3 c=texture(art,q).rgb; return luma(c)*.85+.18*(c.r-c.b)+.1*c.g; }
float thin(vec2 q){ return smoothstep(.09,.26,abs(luma(texture(art,q).rgb)-luma(texture(uSmooth,q).rgb))); }
void main(){ vec4 f=flow(uv); vec4 A=texture(art,uv); vec2 n=vec2(-f.y,f.x)*uPx/uRes; float slant=abs(dot(f.xy,vec2(.50,.866))); float press=mix(slant,noise(gl_FragCoord.xy/uSize*uRes/uPx/70.),.25); float s=mix(.42,1.55,smoothstep(.1,.9,press))*mix(.8,1.15,smoothstep(.1,.6,f.a)); float hair=max(thin(uv),max(thin(uv+n*1.8),thin(uv-n*1.8))); s*=1.-.5*hair; float a=0.,b=0.,wa=0.,wb=0.;
  for(int i=-4;i<=4;i++){ float d=float(i)*.95; float v=g(uv+n*d); float x=exp(-d*d/(2.*s*s)), y=exp(-d*d/(2.*s*s*2.9)); a+=v*x; wa+=x; b+=v*y; wb+=y; }
  vec4 W=texture(wide,uv); float night=(1.-smoothstep(.22,.42,luma(W.rgb)))*smoothstep(.55,.68,texture(mood,vec2(.5)).r); float dif=b/wb-a/wa, plain=1.-mix(.75,.62,night)*hair;
  o=vec4(clamp(dif*mix(11.,4.,max(A.a,smoothstep(.12,.42,W.a)))*plain,0.,1.),A.a,g(uv),1); }`;
const ALONG = NEAR + `void main(){ vec2 t=uPx/uRes; vec4 c=texture(across,uv), f=flow(uv); float s=c.r, w=1.; float reach=mix(1.5,22.,smoothstep(.40,.8,f.z));
  for(int k=0;k<2;k++){ vec2 q=uv, d=k==0?f.xy:-f.xy; for(int i=1;i<=4;i++){ q+=d*t*1.5; vec3 v=texture(across,q).rgb; float e2=v.b-c.b, g=exp(-float(i*i)*2.6/reach-e2*e2*45.); s+=g*v.r; w+=g; if(i<4){ vec2 e=flow(q).xy; d=dot(e,d)<0.?-e:e; } } }
  o=vec4(s/w,c.g,0,1); }`;
const FINAL = NEAR + `void main(){ vec2 px=gl_FragCoord.xy/uPx; vec4 sh=texture(sheet,px/512.); vec4 sh2=texture(sheet,px/233.+.37);
  vec2 wob=(sh2.gr-.5)*2.4*uPx/uRes; vec4 m=texture(pig,uv+wob); vec3 T=m.rgb, soft=texture(soft1,uv).rgb;
  // Shading the old way: each colour is laid full at the edge of its shape and drawn out with a wet brush towards the middle.
  float pool=clamp((luma(soft)-luma(T))*1.7,0.,.55), body=1.-luma(T);
  T=pow(max(T,.001),vec3(1.+(sh2.g-.5)*.7+pool*1.5));
  // Ground stone lies unevenly in the paper: crumbs of bare paper, and darker crumbs beside them.
  T*=1.+(sh.b-.5)*.32*smoothstep(.10,.45,body)*(1.-smoothstep(.65,.85,body));
  vec3 paper=vec3(.972,.925,.832)*(1.+(sh.r-.5)*.24+(sh.g-.5)*.05);
  vec3 col=paper*min(T,1.04); col=mix(col,vec3(1.,.992,.970)*(1.+(sh.r-.5)*.05),m.a*.95);
  vec4 a=texture(art,uv); vec2 al=texture(along,uv+wob*.2).rg; float med=teal(a.rgb), l=al.r, dry=(sh.b*.6+sh2.b*.4-.5)*.16; float e=smoothstep(.13,.23,l+dry), F=flow(uv).a;
  // Light touches leave brown-grey, a pressed brush leaves black.
  vec3 stroke=mix(vec3(.42,.37,.33),vec3(.10,.092,.10),smoothstep(.06,.28,F*.75+l*.35)); stroke=mix(stroke,vec3(.40,.38,.38),al.g*.7);
  col=mix(col,min(col,stroke*(1.+(sh.r-.5)*.3)),e*mix(.95,.72,al.g)*(1.-.85*med));
  // Fine marks - eyes, lettering, stitches - straight from a small brush; pale ones on a dark ground turn to ink as well.
  float sm=luma(texture(uSmooth,uv).rgb), la=luma(a.rgb); float fine=smoothstep(.09,.28,sm-la)*(1.-smoothstep(.35,.6,la)); vec3 ha=hsv(a.rgb); fine=max(fine,smoothstep(.55,.68,texture(mood,vec2(.5)).r)*(1.-smoothstep(.10,.22,ha.y*ha.z))*smoothstep(.09,.20,la-sm)*(1.-smoothstep(.22,.42,luma(texture(wide,uv).rgb))));
  // On a dark face the drawing is only a little darker than the skin: judge it by proportion.
  vec3 hz=hsv(texture(uSmooth,uv).rgb); fine=max(fine,smoothstep(.55,.68,texture(mood,vec2(.5)).r)*smoothstep(.30,.62,(sm-la)/(sm+.02))*smoothstep(.10,.22,hz.y*hz.z)*smoothstep(.06,.12,sm));
  col=mix(col,vec3(.13,.12,.125),fine*.9*(1.-a.a)*(1.-med));
  o=vec4(col,1); }`;
// ---- Buttons and panels: paper labels, a brushed edge and a seal-red accent. ----
// The empty ids make every rule weigh the same, so a later line always wins.
// One rule a line. `@game` first keeps it to one page. How to play and the style picker keep their own plain look.
const scope = (id, rules) => rules.trim().split('\n').filter((l) => l.trim() && !l.trim().startsWith('//')).map((l) => { const i = l.indexOf('{'), [sel, pseudo = ''] = l.slice(0, i).trim().split('|'), at = sel.startsWith('@') ? sel.slice(1).split(' ')[0] : '', who = at ? sel.slice(sel.indexOf(' ') + 1) : sel; return `html[data-restyle="${id}"]${at ? `[data-game="${at}"]` : ''}${sel === ':root' ? '' : ` :is(${who}, #_ #_ #_):not(:is(.howto, .styles), :is(.howto, .styles) *)`}${pseudo} ${l.slice(i)}`; }).join('\n');
const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}' fill='none'>${body}</svg>`)}")`;
// For large sheets only: on a small button a fibre would cross the lettering.
const FIBRE = svg(330, 240, `<g stroke-linecap='round'><path d='M-10 60C60 15 105 90 195 51S300 30 345 66M30 225C90 180 135 210 180 165S285 135 345 177' stroke='#fff' stroke-width='1.4' opacity='.55'/><path d='M18 117C75 144 99 90 156 123M225 18C252 45 240 78 282 99M264 210C285 192 309 213 321 195' stroke='#8a7450' stroke-width='.9' opacity='.16'/><path d='M51 33l13 6M213 144l10-9M138 84l7 10' stroke='#6d5a3c' stroke-width='1.2' opacity='.22'/></g>`);
// Paint runs to the edge of a wash and dries darker there.
const DRY = (c) => `inset 0 0 0 1px ${c}, inset 0 -3px 7px ${c}, 0 2px 5px #4a3a2230`;
// An abstract seal: a mortar, its pestle and three grains. No writing.
const SEAL = svg(40, 40, `<path d='M5 3.6C14 2 27 3.2 35.4 4.2 37.6 13 36.4 27 36 35.6 26 37.4 13 36.4 4 36.2 2.6 26 3.6 13 5 3.6Z' fill='#b2301f'/><path d='M10 19h20M12.5 19c0 7 3 11 7.5 11s7.500-4 7.500-11M20 19l7.500-10.500' stroke='#fbf1de' stroke-width='2.800' stroke-linecap='round' stroke-linejoin='round'/><circle cx='13' cy='11' r='1.800' fill='#fbf1de'/><circle cx='18' cy='8.500' r='1.500' fill='#fbf1de'/>`);
// One pull of a wide brush, for the super move.
const PULL = ((u) => `-webkit-mask: ${u} 0 0 / 100% 100% no-repeat !important; mask: ${u} 0 0 / 100% 100% no-repeat !important`)(svg(400, 100, `<path d='M0 7C40 2 84 6 130 4S230 1 280 3 360 2 400 5V95C362 99 320 95 272 97S178 95 122 98 40 95 0 96Z' fill='#000'/><path d='M150 98.500C210 96.500 260 100 330 98M60 2.500C120 .5 160 3 215 1' stroke='#000' stroke-width='1.200' stroke-linecap='round'/>`).replace("%20viewBox", "%20preserveAspectRatio%3D'none'%20viewBox"));
const CSS = scope('hanji', `
:root{ color-scheme: light; --ink: #231e1f; --plum: #efe3cb; --deep: #efe3cb; --night: #efe3cb; --satin: #efe3cb; --gold: #e3b66a; --teal: #0b7a70; --paper: #fbf3e1; --cloth: #fbf3e1; --card: #fbf3e1; --lilac: #4c4245; --lime: #b2301f; --edge: #231e1f; --thread: #231e1f; --rust: #9c2a1a; --pink: #b2301f; --sheen: none; --hue: #231e1f; --shout: "Potta One", "Bangers", sans-serif; --sign: "Potta One", sans-serif; --pixel: Barlow, system-ui, sans-serif; --logo: "Potta One", sans-serif; --lump: 9px 12px 8px 13px / 12px 8px 13px 9px; --clay: none; --lift: none; --wob: 9px 12px 8px 13px / 12px 8px 13px 9px; --glow: 0 0 3px #fbf3e1, 0 0 3px #fbf3e1, 0 0 6px #fbf3e1, 0 0 9px #fbf3e1, 0 0 14px #fbf3e1; }
body, #game{ background: #efe3cb !important; color: var(--ink) !important; }
// Labels
.go, .button, .chip, #act, #do, .round, #pause, #slam, #jump, #run button, #pestle, #next, #speed, .extra, .choices button, #tray .seed, .lump, #yard button, .ware, .choice, .reel, .route, .level, .night, .sheet, .round-card, .pane, .way button, .rack, .job, .look, .job-row .how, p .how, .row:is(button), .pick button, .habit, .person, .seat, .coin{ background: #fbf3e1 !important; color: var(--ink) !important; border: solid var(--ink) !important; border-width: 2px 2.5px 3px 2px !important; border-radius: var(--wob) !important; box-shadow: ${DRY('#d9c39a66')} !important; outline-color: #0000; text-shadow: none !important; -webkit-text-stroke: 0 !important; }
.go, .button, #act, .choices button, #next, .extra.sig, #do.ready{ font-family: var(--shout) !important; font-weight: 400 !important; letter-spacing: 0 !important; }
.go:not(.quiet), .button:not(.quiet), #act, .chip.gold, .extra.sig, #next:is(button):not(:disabled), .on:is(.lump, .chip, .seed, .coin, .rack, .look, .habit, #pestle, #pause), .done:is(.pane, .night, .reel, .route, .way button), #counter button.main{ background: linear-gradient(100deg, #ecc583, #e5b46b 60%, #dfab5f) !important; box-shadow: ${DRY('#a8691f59')} !important; }
.clean:is(.pane, .night, .reel, .way button), .route.perfect, .open.pin{ background: linear-gradient(100deg, #b5dccd, #9ccdbd) !important; box-shadow: ${DRY('#0b7a7055')} !important; }
#act.cure, .rack.on, .gear.on, .card2.on{ background: linear-gradient(100deg, #b5dccd, #9ccdbd) !important; }
.title .go:not(.quiet), .card > .go:not(.quiet){ position: relative; padding-left: 50px !important; padding-right: 16px !important; padding-block: 7px !important; font-size: clamp(19px, 6.2vw, 27px) !important; line-height: 1.1 !important; }
.title .go:not(.quiet), .card > .go:not(.quiet)|::before{ content: ""; position: absolute; left: 11px; top: 50%; width: 30px; height: 30px; margin-top: -15px; background: ${SEAL} 50% / contain no-repeat; }
button:disabled, .go:disabled{ opacity: 1 !important; filter: none !important; background: #ddd0b7 !important; color: #554a46 !important; border-color: #8f8274 !important; box-shadow: none !important; }
button:disabled :is(b, em, small, span, i:empty){ color: inherit !important; }
:is(button, a, .button, .go)|:focus-visible{ outline: 3px solid #b2301f !important; outline-offset: 2px; }
#town, #street, #river, #floor, #room{ outline: none !important; }
.round, #pause, #jump, #do, #yard button, #slam, #pad #slam, .night{ border-radius: 50% 47% 52% 48% / 48% 52% 47% 51% !important; }
.night.long{ border-radius: 24px 20px 26px 21px !important; }
@stealth .night{ border-radius: var(--wob) !important; }
@runner #slam{ border-radius: var(--wob) !important; }
@league #slam{ border-radius: var(--wob) !important; }
@glide #slam{ clip-path: none !important; }
#slam i, #pestle i, #next > i{ background: #dd8a6c !important; opacity: .8; }
#yard button i{ background: #e3b066 !important; }
#yard #sione i, .seed i{ background: #6b5f5a99 !important; }
.seed b, #sione span{ background: #ead9b6 !important; color: var(--ink) !important; }
.seed.poor b{ background: #d3c6ad !important; }
#slam span, #pestle span, .move b, .move small, .extra, .row :is(b, span, .end), .mate :is(b, span), .person .name{ color: var(--ink) !important; text-shadow: none !important; -webkit-text-stroke: 0 !important; }
#stick{ background: #fbf3e166 !important; border-color: #231e1f88 !important; } #stick i{ background: #fbf3e1cc !important; }
.on:is(.look, .rack){ outline: 3px solid #b2301f; outline-offset: 2px; }
// Lettering on the painting
.money, .shift, .shift small, .money small, #night b, #night small, #tokens, #score, .door b, #tip:not(.lump), #sub, #area, .bubble.money{ color: var(--ink) !important; text-shadow: 0 0 8px #fbf3e1 !important; -webkit-text-stroke: 5px #fbf3e1 !important; paint-order: stroke fill; filter: none !important; }
@league #score{ -webkit-text-stroke: 0 !important; }
.money small i, #hinges i, #stilts i{ -webkit-text-stroke: 0; background: #c2492f !important; border-color: var(--ink) !important; box-shadow: none !important; } :is(.money small, #hinges, #stilts) i.gone{ background: #231e1f38 !important; } :is(.money small, #hinges, #stilts) i.brace{ background: #0b7a70 !important; }
@platform .money small i{ background: none !important; border-color: #a8691f !important; filter: none !important; } @platform .money small i.gone{ border-color: #231e1f55 !important; }
#hud .money, #tokens{ color: #8a2415 !important; }
#hud|::before{ display: none !important; }
@garden #hud|::before{ display: block !important; inset: 0 -100vw auto !important; background: linear-gradient(#efe6d0f2 30%, #efe6d000) !important; }
#print{ display: none !important; }
#banner, #shout, h1, h2, h3{ font-family: var(--shout) !important; font-weight: 400 !important; color: var(--ink) !important; text-shadow: var(--glow) !important; -webkit-text-stroke: 0 !important; filter: none !important; }
#banner, #shout{ -webkit-text-stroke: 7px #fbf3e1 !important; paint-order: stroke fill; }
#banner:not(.on){ visibility: hidden; }
#pops b{ font-family: var(--shout) !important; color: #9c2a1a !important; -webkit-text-stroke: 1cqh #fbf3e1 !important; } #pops b.heal{ color: #0b6b62 !important; }
#pops .ribbon{ background: #b5dccd !important; border-color: var(--ink) !important; box-shadow: none !important; }
#pops .ribbon b{ color: var(--ink) !important; } #pops .ribbon|::after{ display: none; }
#ring i{ border-color: #fbf3e1 !important; box-shadow: 0 0 0 3px var(--ink), inset 0 0 0 3px var(--ink) !important; } #ring b{ border-color: #b2301f !important; filter: none !important; }
#wash.hurt{ background: radial-gradient(#b2301f00 35%, #b2301f88 100%) !important; }
.bar, .board .bar, #score .bar{ background: #fbf3e1 !important; border: 2px solid var(--ink) !important; border-radius: 6px 4px 7px 5px !important; box-shadow: none !important; }
.bar i{ background: #c2492f !important; box-shadow: none !important; }
.board, .count, #hint, #tip, #tell, #next:is(p, div), .side, #list li, #cutin blockquote, .bubble, #talk, #info, .meet, .card .him, .reveal, .paper, .keys div, .mate, .newlook, #counter, .crowd, .sum li, #wet{ background: #fbf3e1 !important; color: var(--ink) !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: ${DRY('#d9c39a66')} !important; outline: 0 !important; text-shadow: none !important; }
.count i{ border-color: var(--ink) !important; } #scripts i.on{ background: #d9962f !important; border-color: var(--ink) !important; }
@fling #tip{ background: none !important; border: 0 !important; box-shadow: none !important; text-shadow: var(--glow) !important; }
@league #tip{ background: none !important; border: 0 !important; box-shadow: none !important; }
.title .him{ background-color: #0000; }
#place{ opacity: .72; }
.board, .board small, .side header em, #tell small, #tally small, .keys b, #info .line, #info .med, #info .x, #info h3 small, #tip b{ color: var(--ink) !important; }
.keys b, #tray p b, #tip b, #talk b{ color: #8a2415 !important; }
#list li.done{ background: #b5dccd !important; } #list li.owed{ background: #ddd0b7 !important; } #list li.go{ background: #ecc583 !important; animation: none !important; }
.board.late{ background: #f0b8a2 !important; } #next.near{ background: #ecc583 !important; }
.bubble.zombie{ background: #d5dcab !important; } .bubble.pet{ background: #f1cdbd !important; }
.bubble.money{ background: none !important; border: 0 !important; box-shadow: none !important; }
// Trays and full sheets
#tray, #show, #controls{ background: ${FIBRE} 0 0 / 330px 240px, #f0e4cb !important; border-color: var(--ink) !important; color: var(--ink); box-shadow: 0 -2px 0 #231e1f, 0 -5px 14px #4a3a2226 !important; }
@match #tray{ background: none !important; box-shadow: none !important; }
@fling #tray{ border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: none !important; }
#counter .down{ background: #ead9b6 !important; color: var(--ink) !important; } #counter .down span{ color: #8a2415 !important; }
#counter .choices button{ background: #fbf3e1; border-color: var(--ink) !important; }
#panel{ background-color: #0000; }
#panel:not(.dim, .clear, .title, .bench, :empty){ background: #f3e8d0d9; }
#panel:has(> .title){ background: none !important; }
#panel.dim{ background: ${FIBRE} 0 0 / 330px 240px, #f3e8d0f5 !important; color: var(--ink) !important; }
#panel.clear{ background: linear-gradient(#f3e8d000 40%, #f3e8d0f7 72%) !important; }
.stuck{ background: linear-gradient(#f3e8d000, #f3e8d0 30%) !important; }
@index .card{ background: ${FIBRE} 0 0 / 330px 240px, #f7ecd6 !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: 0 4px 18px #4a3a2240 !important; }
@glide #panel.dim .card{ background: ${FIBRE} 0 0 / 330px 240px, #f7ecd6 !important; box-shadow: 0 4px 18px #4a3a2240 !important; border: 2px solid var(--ink); border-radius: var(--wob) !important; }
.card, .card p, .card li, .quote, dl, dt, .label, .cash, .to, .crowd b, .sum li{ color: var(--ink) !important; text-shadow: none !important; }
.needs li{ background: #b5dccd !important; color: var(--ink) !important; }
.earned li{ opacity: .8 !important; } .earned li i, .badges i{ border-color: var(--ink) !important; } .on:is(.earned li) i, .badges i.on{ background: #c2492f !important; }
dd, .cash, .ware em, .card2 em, .back em, .choice em, .rack em, .job em, .look em, .night em, .sheet em, .level b, .no, .gear b, .upgrade p b{ color: #8a2415 !important; font-family: var(--shout) !important; font-weight: 400 !important; }
.on:is(.look, .rack) em{ color: #701a0e !important; }
.sheet small, .night small, .round-card, .route small, .reel small{ color: #4c4245 !important; }
.stamps i{ background: #ead9b6 !important; color: #4c4245 !important; } .stamps i.got{ background: #0b6b62 !important; color: #fbf3e1 !important; }
.route b{ background: #ead9b6 !important; color: #8a2415 !important; }
.pips i{ background: #ead9b6 !important; } .pips i.on, .marks i.on{ background: #0b7a70 !important; }
.pin{ background: #fbf3e1 !important; color: var(--ink) !important; border-radius: 5px 7px 4px 8px; }
.me{ background: #b2301f !important; border-radius: 50%; }
.room, #map, #talk > canvas{ border: 2px solid var(--ink) !important; border-radius: 6px 9px 5px 8px; background: #ead9b6 !important; filter: saturate(.78) sepia(.16) contrast(1.02); }
.way{ background-color: #a8956b !important; background-blend-mode: screen; color: var(--ink) !important; text-shadow: var(--glow) !important; border: 2px solid var(--ink); box-shadow: none !important; }
.gear.poor, .card2.poor, .person.poor{ filter: none !important; background: #ddd0b7 !important; } :is(.gear, .card2).poor .pic{ opacity: .45; }
.gear.fresh|::after{ background: #b2301f !important; color: #fbf3e1 !important; }
#pocket .coin b, #counter .coin b{ color: var(--ink) !important; } .coin|::before{ color: #4c4245 !important; }
// Dancers
.person, .seat, #info .face{ background: linear-gradient(#f7ecd6, #e4d2ab) !important; }
.person .name, .stars{ background: #fbf3e1 !important; color: var(--ink) !important; left: 0 !important; right: 0 !important; bottom: 0 !important; padding: 1px 0 2px; text-shadow: none !important; }
.picked:is(.seat, .person), .drop:is(.seat, .person){ outline: 3px solid #b2301f !important; outline-offset: -1px; }
.tok{ background: #8a2415 !important; color: #fbf3e1 !important; } #licence i.gone{ background: #cdbfa2 !important; } #licence i{ background: #0b7a70 !important; box-shadow: none !important; }
#speed[aria-pressed=true]{ background: #ecc583 !important; }
// Title pages: the painting runs down into bare paper, and the words sit on that.
.title{ color: var(--ink) !important; }
.title:not(#panel, #game *){ background: linear-gradient(#f3e8d000 36%, #f3e8d0e6 62%, #f3e8d0 80%), #efe3cb var(--poster, none) 50% 0 / cover no-repeat !important; }
@fling .title{ background: linear-gradient(#f3e8d000 36%, #f3e8d0e6 60%, #f3e8d0 80%) !important; }
@swipe .title{ background: linear-gradient(#f3e8d000 34%, #f3e8d0e6 56%, #f3e8d0 78%) !important; }
@runner .title{ background: linear-gradient(#f3e8d000 40%, #f3e8d0e6 62%, #f3e8d0 82%) !important; }
@glide .title{ background: linear-gradient(#f3e8d000 44%, #f3e8d0e6 66%, #f3e8d0 84%) !important; }
.title .front{ background: linear-gradient(#f3e8d0b3, #f3e8d000 26%, #f3e8d000 60%, #f3e8d0f2 82%) !important; }
.title .foot{ background: linear-gradient(#f3e8d000, #f3e8d0f2 26%) !important; }
.title h1{ font-size: clamp(28px, 10.2vw, 60px) !important; color: #9c2a1a !important; transform: none !important; }
.title h1 small{ color: var(--ink) !important; }
.title h1 + h2{ color: var(--ink) !important; transform: none !important; }
.title .card{ text-shadow: var(--glow) !important; }
.title .card p, .title p, .title .foot p{ color: var(--ink) !important; text-shadow: var(--glow) !important; font-weight: 600; }
@glide .title h1{ font-size: 28px !important; }
@swipe .shift{ font-size: 18px !important; white-space: nowrap; }
@glide .money{ -webkit-text-stroke: 0 !important; background: #fbf3e1 !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; font-size: 23px !important; padding: 6px 9px !important; text-shadow: none !important; }
@glide .money small{ font-size: 12px !important; text-shadow: none !important; }
@glide .board{ min-width: 0 !important; } @glide .board span{ font-size: 21px !important; }
@glide .board small{ font-size: 12px !important; }
@glide #banner{ background: none !important; box-shadow: none !important; }
// The battle's three moods each have a paint of their own.
#moves{ --brash: #eda88f; --sly: #cbb6d8; --cute: #f3c3c2; }
.move{ background: linear-gradient(170deg, #fff6, #fff0 45%), var(--c) !important; color: var(--ink) !important; border: solid var(--ink) !important; border-width: 2px 2.5px 3px 2px !important; border-radius: var(--wob) !important; box-shadow: ${DRY('#5a2a2040')} !important; outline: 0 !important; }
.move em{ background: #fbf3e1 !important; color: #8a2415 !important; border: 2px solid var(--ink); } .move em.stale{ color: #554a46 !important; }
.extra.bag:not(:disabled){ background: #b5dccd !important; }
.grit i{ background: #231e1f26 !important; } .grit i.on{ background: #d9962f !important; box-shadow: none !important; }
.blisters{ background: #ddd6c6 !important; } .blisters i.gone{ background: #a89f92 !important; }
#cutin{ background: #f3e8d0b3 !important; }
#cutin .band{ background: ${FIBRE} 0 0 / 330px 240px, linear-gradient(90deg, #e8b98a, #d98f78) !important; border-color: var(--ink) !important; outline: 0 !important; ${PULL}; border: 0 !important; }
#cutin cite, .paper h3{ color: #9c2a1a !important; }
.owner, .pet, #cutin .who, .big{ filter: none !important; } .pet.charged{ filter: drop-shadow(0 0 7px #d9962f) !important; animation: none !important; }
.versus{ border-color: var(--ink) !important; } .row:is(:disabled){ filter: none !important; } .row:is(:disabled) .face{ opacity: .45; }
.mate.on{ background: #f3d9a6 !important; }
// The super move
#legend-go:not(#legend){ background: none !important; border: 0 !important; filter: none !important; opacity: .9 !important; } #legend-go .glass{ fill: #fbf3e1e6 !important; } #legend-go .dose{ fill: #0b9385 !important; } #legend-go .rim{ stroke: #231e1f !important; stroke-width: 3.4 !important; }
#legend-go.full .glass{ fill: #fbf3e1 !important; } #legend-go.full .rim{ stroke: #b2301f !important; }
#legend .veil{ background: ${FIBRE} 0 0 / 330px 240px, #f3e8d0f5 !important; }
#legend .veil, #legend .slab|::after{ content: none !important; }
#legend .slab{ background: radial-gradient(60% 90% at 30% 20%, #ffffff30, #fff0), linear-gradient(100deg, #0a6b63, #2b8f83 55%, #6fb6a4) !important; border: 0 !important; box-shadow: none !important; outline: 0 !important; border-radius: 0 !important; ${PULL}; clip-path: none !important; }
#legend .slab|::before{ content: none !important; }
#legend .slab i{ background: repeating-linear-gradient(2deg, #fff0 0 21px, #fbf3e140 21px 23px, #fff0 23px 52px, #231e1f26 52px 54px) !important; opacity: 1 !important; box-shadow: none !important; border: 0 !important; -webkit-mask: none !important; mask: none !important; }
#legend .slab img{ filter: none !important; }
#legend .line, #legend .name{ color: var(--ink) !important; background: none !important; border: 0 !important; box-shadow: none !important; font-family: var(--shout) !important; font-weight: 400 !important; text-transform: none !important; text-shadow: none !important; -webkit-text-stroke: 9px #f6ecd6; paint-order: stroke fill; }
#legend .name{ font-size: clamp(38px, 11vw, 96px) !important; line-height: 1.02 !important; }
#legend .name span{ color: var(--ink) !important; background: none !important; box-shadow: none !important; text-shadow: none !important; } #legend .name span:last-child{ color: #9c2a1a !important; }
@match #legend .slab{ -webkit-mask: none !important; mask: none !important; border-radius: 50% 47% 52% 48% / 48% 52% 47% 51% !important; }
@stealth #legend .slab{ -webkit-mask: none !important; mask: none !important; clip-path: polygon(0 0, 100% 0, 100% 74%, 0 80%) !important; } @stealth #legend .slab i{ display: none; }
// The staff room
@collection body > header{ background: none !important; } @collection #cash{ color: #8a2415 !important; } @collection h1{ color: #9c2a1a !important; }
@collection .lead, small{ color: #4c4245 !important; }
@collection #doors{ background: ${FIBRE} 0 0 / 330px 240px, #f0e4cb !important; border-color: var(--ink) !important; } 
@collection #doors a{ color: var(--ink); font: 400 15px/1 var(--shout); }
@collection #doors a[aria-current="page"]{ background: #e5b46b !important; }
@collection #doors .fresh|::after{ background: #b2301f !important; }
@collection .new{ background: #9c2a1a !important; color: #fbf3e1 !important; }
@collection .script, .badge, dialog{ background: ${FIBRE} 0 0 / 330px 240px, #fbf3e1 !important; color: var(--ink) !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: ${DRY('#d9c39a66')} !important; text-shadow: none !important; }
@collection .script > header{ border-color: #0b7a70 !important; } @collection .script p{ color: #4c4245 !important; }
@collection .script .filled{ border-color: #b2301f; color: #a82a1a; opacity: 1; }
@collection .card{ background: ${FIBRE} 0 0 / 330px 240px, #cfe3d3 !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: ${DRY('#0b7a7033')} !important; }
@collection .card li{ border-color: #0b6b62; color: #0b5a53 !important; } @collection .card li.on{ color: #0000 !important; }
@collection .stage|::before{ background: radial-gradient(ellipse 60% 55% at 50% 45%, #fbf3e1, #fbf3e100 75%), radial-gradient(ellipse 40% 6% at 50% 95%, #231e1f33, #0000 100%) !important; }
@collection .stage.lit|::after{ background: radial-gradient(circle at 50% 45%, #fffdf5d9, #0000 65%) !important; }
@collection .stage img{ filter: none !important; } @collection .stage.locked img{ filter: contrast(.15) brightness(.75) sepia(.3) !important; }
@collection .turn{ background: #fbf3e1 !important; color: var(--ink) !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; }
@collection .label h3{ color: #9c2a1a !important; }
@collection .rail button{ background: linear-gradient(#f7ecd6, #e4d2ab) !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; } 
@collection .rail .locked i{ filter: contrast(.15) brightness(.75) sepia(.3) !important; } @collection .rail [aria-pressed="true"]{ box-shadow: 0 0 0 3px #b2301f !important; }
@collection .badge|::before{ background: #cdbfa2 !important; } @collection .badge :is(small, p){ color: #4c4245 !important; } @collection .badge .kind{ color: #0b6b62 !important; }
@collection .badge.leads{ box-shadow: 0 0 0 3px #b2301f !important; } @collection .badge.locked{ background: #e6dac0 !important; } @collection .badge.locked .mug{ filter: contrast(.15) brightness(.75) sepia(.3) !important; }
@collection .jobs button{ background: #fbf3e1 !important; color: #0b5a53 !important; border: 2px solid #0b6b62 !important; border-radius: var(--wob) !important; } @collection .jobs [aria-pressed="true"]{ background: #0b6b62 !important; color: #fbf3e1 !important; }
@collection .shelf{ background: linear-gradient(#f7ecd6, #ead9b6) !important; box-shadow: 0 0 0 2px var(--ink) !important; border-radius: 4px 7px 5px 8px !important; }
@collection .cup{ color: var(--ink) !important; } @collection .cup b{ border-color: #6d5a3c !important; } @collection .cup.locked b{ color: #4c4245 !important; } @collection .cup.locked i{ filter: contrast(.15) brightness(.8) sepia(.3) !important; }
@collection dialog|::backdrop{ background: #f3e8d0d9; } @collection dialog li{ background: #ead9b6 !important; }
@collection #news{ background: #b5dccd !important; color: var(--ink) !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; box-shadow: 0 4px 14px #4a3a2240 !important; }
`.replace(/\} (?=[@#.:])/g, '}\n'));
// Wide windows: the painting on one side, a sheet of paper for the words on the other.
const H = 'html[data-restyle="hanji"]:not(#_#_#_#_)';
const WIDEPAGE = `@media (min-width: 700px) {
  ${H}:is([data-game="chase"], [data-game="match"]) .title { background: #efe3cb !important; }
  ${H}:is([data-game="chase"], [data-game="match"]) .title .card { background: #f7ecd6 !important; border: 2px solid var(--ink) !important; border-radius: var(--wob) !important; }
  ${H}:is([data-game="siege"], [data-game="stealth"], [data-game="platform"], [data-game="garden"]) .title { --w: 29vh; background: linear-gradient(#f3e8d000 36%, #f3e8d0e6 62%, #f3e8d0 80%), linear-gradient(90deg, #f3e8d0 calc(50% - var(--w)), #f3e8d000 calc(50% - var(--w) + 9vh), #f3e8d000 calc(50% + var(--w) - 9vh), #f3e8d0 calc(50% + var(--w))), #f3e8d0 var(--poster) 50% 0 / auto 100% no-repeat !important; }
  ${H}[data-game="siege"] .title { --w: 37vh; } ${H}[data-game="garden"] .title { --w: 27vh; }
  ${H} .title h1:not(#game *, #panel.title *) { font-size: 50px !important; }
}
@media (min-aspect-ratio: 1/1) {
  ${H}[data-game="tower"] .title, ${H}[data-game="league"] .title { background: linear-gradient(90deg, #f3e8d000 36%, #f3e8d0 52%), #f3e8d0 var(--poster) 0 12% / 58% auto no-repeat !important; }
  ${H}[data-game="glide"] .title { background: linear-gradient(90deg, #f3e8d000 40%, #f3e8d0e6 72%) !important; }
  ${H}[data-game="stealth"] #legend .slab { clip-path: polygon(44% 0, 100% 0, 100% 100%, 30% 100%) !important; }
}
@media (max-height: 480px) and (orientation: landscape) { ${H}:is([data-game="stealth"], [data-game="platform"]) .title { background: linear-gradient(90deg, #f3e8d0 44%, #f3e8d000 66%), #efe3cb var(--poster) 100% 0 / 52% auto no-repeat !important; } }`;
const PAINTS = { paper: '#fbf3e1', ink: '#231e1f', line: '#231e1f', soft: '#f0dfbd', glow: '#e3b066', onGlow: '#231e1f', red: '#9c2a1a', teal: '#0b7a70', font: '"Potta One", Bangers, sans-serif', weight: 400, round: '9px 12px 8px 13px / 12px 8px 13px 9px', shade: '0 2px 6px #4a3a2230', wall: '#efe0c2' };
export default {
  id: 'hanji', name: 'Hanji Ink', calm: true, base: 'paper',
  blurb: 'Soft mineral paint and a loose black brush line on warm mulberry paper.',
  ground: '#d3c7ab',
  textures: { sheet },
  passes: [
    { name: 'gather', scale: .125, frag: GATHER }, { name: 'wide0', scale: .125, frag: WIDE('gather', 'vec2(1,0)') }, { name: 'wide', scale: .125, frag: WIDE('wide0', 'vec2(0,1)') },
    { name: 'count0', scale: .125, frag: COUNT }, { name: 'count1', scale: .125, frag: WIDE('count0', 'vec2(1,0)', 5.5) }, { name: 'count', scale: .125, frag: WIDE('count1', 'vec2(0,1)', 5.5) }, { name: 'mood', scale: .02, frag: MOOD },
    { name: 'dabs', scale: .5, frag: DABS }, { name: 'finea', scale: 1, frag: FINEA }, { name: 'art', scale: 1, frag: ART },
    { name: 'pig', scale: .5, frag: PIG }, { name: 'soft0', scale: .25, frag: WIDE('pig', 'vec2(1,0)', 1.6) }, { name: 'soft1', scale: .25, frag: WIDE('soft0', 'vec2(0,1)', 1.6) },
    { name: 'across', scale: .75, frag: ACROSS }, { name: 'along', scale: .75, frag: ALONG }, { name: 'final', frag: FINAL },
  ],
  css: CSS + WIDEPAGE + sharedCss('hanji', PAINTS),
};
