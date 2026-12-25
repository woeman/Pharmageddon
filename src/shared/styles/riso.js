// Corner Store Riso: three spot inks and a teal, printed one after the other on uncoated stock.
import { sharedCss } from './shared-css.js';
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function field(S, cells, r, sx = 1, sy = 1) {
  const cx = Math.max(1, Math.round(cells * sx)), cy = Math.max(1, Math.round(cells * sy)), g = Float32Array.from({ length: cx * cy }, r), o = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let u = x / S * cx, v = y / S * cy; const i = u | 0, j = v | 0; u -= i; v -= j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (i + 1) % cx, b = (j + 1) % cy;
    o[y * S + x] = (g[j * cx + i] * (1 - u) + g[j * cx + a] * u) * (1 - v) + (g[b * cx + i] * (1 - u) + g[b * cx + a] * u) * v;
  } return o;
}
function even(f) { const n = f.length, h = new Float64Array(4096); let lo = 1e9, hi = -1e9; for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 4095 / (hi - lo); for (const v of f) h[((v - lo) * k) | 0]++; for (let i = 1; i < 4096; i++) h[i] += h[i - 1]; return f.map((v) => h[((v - lo) * k) | 0] / n); }
const add = (S, ...p) => { const o = new Float32Array(S * S); for (const [f, w] of p) for (let i = 0; i < o.length; i++) o[i] += f[i] * w; return o; };
const stock = () => {
  const S = 512, r = rng(11), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), d = x.createImageData(S, S);
  const grain = even(add(S, [field(S, 256, r), .6], [field(S, 512, r), .3], [field(S, 90, r), .12]));   // the grain-touch screen
  const drum = even(add(S, [field(S, 5, r, 1, .7), .5], [field(S, 24, r), .3], [field(S, 70, r, 1, .12), .22]));   // where the roller ran dry
  const fibre = add(S, [field(S, 200, r, .25, 1), .5], [field(S, 256, r), .5]);
  for (let i = 0; i < S * S; i++) { d.data[i * 4] = grain[i] * 255; d.data[i * 4 + 1] = drum[i] * 255; d.data[i * 4 + 2] = fibre[i] * 255; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c;
};
const SEP = `
float PL=0.;   // 1 on the blue building plans, which are printed on hot paper instead
float plan(vec3 w){ return smoothstep(.26,.34,w.b-max(w.r,w.g))*(1.-smoothstep(.34,.46,w.r))*(1.-smoothstep(.42,.52,w.g)); }
float med(vec3 c, vec3 w){ vec3 a=c-luma(c), b=w-luma(w), h=hsv(c); float m=min(1.,teal(c)*2.2)*smoothstep(.70,.80,max(c.g,c.b))*smoothstep(.06,.17,length(a-b));
  return max(m,PL*smoothstep(.47,.49,h.x)*(1.-smoothstep(.585,.60,h.x))*smoothstep(.4,.5,h.y)*smoothstep(.48,.56,c.g)*(1.-smoothstep(.33,.37,c.r))); }
float bump(float x, float a, float b, float c, float d){ return smoothstep(a,b,x)*(1.-smoothstep(c,d,x)); }
// Zombie skin and lime sweets: a sour yellow green that no lawn in the game uses.
float sick(vec3 c, vec3 w){ vec3 h=hsv(c); float far=smoothstep(.75,.85,h.y);
  float g=bump(h.x,.163,.183,.25+far*.08,.285+far*.08)*smoothstep(.25,.35,h.y)*smoothstep(.30,.46,h.z);
  g=max(g,bump(h.x,.140,.150,.18,.20)*bump(h.y,.155,.185,.40,.50)*bump(h.z,.45,.55,.93,.97)*(1.-smoothstep(.0,.03,w.g-w.r)));   // the ink-wash bowlers
  g=max(g,bump(h.x,.26,.29,.40,.43)*bump(h.y,.15,.19,.36,.42)*smoothstep(.55,.65,h.z)*smoothstep(.02,.08,w.b-w.r));   // by the water
  return max(g*(1.-PL),PL*bump(h.x,.45,.47,.545,.56)*bump(h.y,.18,.24,.50,.56)*smoothstep(.40,.50,c.r)); }
// How much of each ink a colour asks for: x coral, y yellow, z blue. w: bare paper.
vec4 ink(vec3 c, vec3 w){ vec3 h=hsv(c); float x=h.x+.05*smoothstep(.70,.72,h.x)*(1.-smoothstep(.76,.80,h.x))*smoothstep(.47,.60,h.z), s=smoothstep(.07,.55,h.y), l=luma(c), lw=luma(w), night=1.-smoothstep(.10,.36,lw);
  float up=(l-lw)/(lw*.6+.2), v=clamp(h.z+(l-lw)*3.2*night+.10*night*smoothstep(.0,.05,l-lw),0.,1.); // open up the dark scenes
  float tile=night*(1.-smoothstep(.42,.6,h.y))*smoothstep(.23,.36,h.z); v=min(1.,v+.26*tile); // moonlit tiles step through the tints
  float bare=(1.-smoothstep(.06+.12*clamp(up,0.,1.),.13+.2*clamp(up,0.,1.),h.y))*smoothstep(.62,.80,h.z)*smoothstep(-.06,.12,up);
  bare=max(bare,(1.-smoothstep(.27,.35,h.y))*smoothstep(.61,.72,h.z)*(1.-smoothstep(.40,.52,lw)));
  float green=bump(x,.17,.22,.40,.47), purple=bump(x,.725,.765,.80,.88), cream=bump(x,.03,.08,.20,.26), grassy=smoothstep(.02,.09,w.g-max(w.r,w.b));
  float co=max(1.-smoothstep(.05,.13,x), smoothstep(.735,.775,x));
  float ye=max(mix(.25,1.,smoothstep(.0,.075,x))*(1.-smoothstep(.40,.47,x)), .25*smoothstep(.93,1.,x));
  float bl=(.66-.40*grassy)*green+smoothstep(.42,.52,x)*(1.-smoothstep(.73,.78,x))+.40*purple*(1.-smoothstep(.0,.25,up));
  float dark=1.-smoothstep(.08,.92,v);
  vec3 i=vec3(co*s, ye*mix(s,pow(s,.55),green)*smoothstep(.14,.30,h.z), bl*s*.8*(1.-.85*tile)+dark*(1.-.35*co*s)*(1.-.6*purple*smoothstep(.1,.4,up)*s));
  i.z=min(i.z,mix(1.,mix(.70,.45,max(smoothstep(.0,.25,up),smoothstep(.36,.5,h.z)*(1.-grassy))),green*s*smoothstep(.24,.32,h.z)));
  i.x+=(1.-smoothstep(.10,.25,v))*.85;                                       // black is blue with coral over it
  i.y+=cream*(1.-s)*.45*smoothstep(.5,.8,h.z); i.z+=(1.-cream)*(1.-s)*.20*smoothstep(.6,.8,h.z);   // pale skies and walls still get a tint, so the coat is the only bare paper
  i=mix(clamp(i,0.,1.),vec3(0),bare);
  // Flat poster skies: a pink fade with yellow suns.
  float cream2=bump(h.x,.085,.095,.125,.135)*bump(h.y,.205,.245,.42,.50)*smoothstep(.88,.94,h.z), sun=bump(h.x,.005,.012,.045,.055)*bump(h.y,.72,.76,.84,.88)*smoothstep(.915,.94,h.z)*(1.-smoothstep(.36,.46,w.b))*(1.-uPic);
  i=mix(i,vec3(.12+.42*smoothstep(.95,.35,uv.y),0.,0.),cream2*(1.-bare)); i=mix(i,vec3(.62*smoothstep(.62,.40,uv.y),1.,0.),sun);
  float air=bump(h.x,.42,.45,.56,.60)*bump(h.y,.05,.08,.20,.26)*smoothstep(.76,.84,h.z)*(1.-night)*smoothstep(.62,.72,lw); i=mix(i,vec3(0.,0.,mix(.20,.56,smoothstep(.70,1.,uv.y))),air); bare*=1.-air;   // day skies fade to the horizon
  if(PL>.01){ float wall=smoothstep(.79,.85,h.z)*smoothstep(.34,.46,h.y), dk=1.-smoothstep(.42,.58,h.z), pale=smoothstep(.55,.66,c.r)*(1.-smoothstep(.30,.42,h.y));
    vec3 q=vec3(.80,.10+.9*smoothstep(.75,.12,uv.y),0.); q=mix(q,vec3(0.,0.,1.),wall); q=mix(q,vec3(0),pale); q=mix(q,vec3(.8,0.,1.),dk);
    float own=PL*max(dk,max(bump(h.x,.54,.56,.66,.70),1.-smoothstep(.04,.08,h.y))); i=mix(i,q,own); bare=mix(bare,pale,own); }
  return vec4(i,bare); }
// Flat tints, not gradients.
float step5(float d){ float r=0.; r=mix(r,.24,smoothstep(.10,.15,d)); r=mix(r,.46,smoothstep(.32,.37,d)); r=mix(r,.70,smoothstep(.55,.60,d)); return mix(r,1.,smoothstep(.76,.81,d)); }
`;
const WIDE = (src, d) => `void main(){ vec2 t=${d}/uSize; vec4 s=vec4(0); float w=0.; for(int i=-7;i<=7;i++){ float g=exp(-float(i*i)/26.); s+=g*texture(${src},uv+t*float(i)*(uPx*.5)); w+=g; } o=s/w; }`;
const FLAT = (src, r) => `void main(){ vec2 t=${r}*uPx*.5/uSize; vec3 best=vec3(0); float low=1e9; for(int k=0;k<4;k++){ vec2 d=vec2(k%2==0?-1.:1.,k<2?-1.:1.); vec3 m=vec3(0),s=vec3(0); for(int y=0;y<3;y++)for(int x=0;x<3;x++){ vec3 c=texture(${src},uv+d*vec2(x,y)*t).rgb; m+=c; s+=c*c; } m/=9.; s=abs(s/9.-m*m); float v=s.r+s.g+s.b; if(v<low){low=v;best=m;} } o=vec4(best,1); }`;

const uri = (svg) => `url("data:image/svg+xml,${svg.replace(/[\n\r]+\s*/g, '').replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
const P = '#f4efe4', U = '#1f3b96', K = '#1b1840', C = '#ff625a', Y = '#ffd42e', T = '#06a89c';
// Two flat inks printed a little out of line; where they cross they multiply.
const print = (a, b, d = 4) => `background: linear-gradient(${a}, ${a}) 0 0 / calc(100% - ${d}px) calc(100% - ${d}px) no-repeat, linear-gradient(${b}, ${b}) ${d}px ${d}px / calc(100% - ${d}px) calc(100% - ${d}px) no-repeat !important; background-blend-mode: multiply !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; outline: 0; text-shadow: none !important; -webkit-text-stroke: 0 !important;`;
const slab = (a, b, d = 4) => print(a, b, d).replace('multiply', 'normal');
const card = (bg = P, edge = U) => `background: ${bg} !important; border: 2.5px solid ${edge} !important; border-radius: 0 !important; box-shadow: 3px 3px 0 ${C} !important; outline: 0; text-shadow: none !important; -webkit-text-stroke: 0 !important;`;
const DOTS = (col, size, r) => `radial-gradient(circle, ${col} ${r}px, #0000 ${r + .6}px) 0 0 / ${size}px ${size}px`;
// The little canvases in the page, which the shader can't reach: the same few inks, with the red plate nudged.
const PIC = uri(`<svg xmlns="http://www.w3.org/2000/svg"><filter id="k" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation=".45"/><feColorMatrix values="1.05 0 0 0 0 .24 .84 0 0 0 0 .04 1.02 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="1.1"/><feFuncG type="linear" slope="1.13"/><feFuncB type="linear" slope="1.16"/></feComponentTransfer><feComponentTransfer result="q"><feFuncR type="discrete" tableValues=".12 .15 .30 .66 .98 .97 .957"/><feFuncG type="discrete" tableValues=".20 .34 .42 .64 .84 .92 .937"/><feFuncB type="discrete" tableValues=".42 .37 .34 .36 .78 .88 .894"/></feComponentTransfer><feColorMatrix in="q" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r"/><feOffset in="r" dx="1.2" dy=".8" result="r2"/><feColorMatrix in="q" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" result="gb"/><feBlend in="r2" in2="gb" mode="screen"/><feComposite in2="SourceAlpha" operator="in"/></filter></svg>`).replace(/"\)$/, '#k")');
// The town map: green paddocks print yellow, the river blue, the roads and jacarandas pink.
const MAP = uri(`<svg xmlns="http://www.w3.org/2000/svg"><filter id="k" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feColorMatrix values="3.4 -1.2 -1.1 0 .04 1.5 1.4 -1.4 0 -.38 .2 .3 1.2 0 -.65 0 0 0 1 0"/><feComponentTransfer><feFuncR type="discrete" tableValues=".12 .15 .3 .66 .98 1 .96"/><feFuncG type="discrete" tableValues=".12 .23 .38 .4 .62 .83 .94"/><feFuncB type="discrete" tableValues=".3 .3 .4 .59 .6 .85 .89"/></feComponentTransfer></filter></svg>`).replace(/"\)$/, '#k")');
const N = ':not(:where(.howto *, .styles *))';   // those two dialogs keep their own plain look
const H = 'html[data-restyle="riso"]';
const S = H.replace(']', '][data-game="collection"]');
const CSS = `
${H} { --ink: ${K}; --plum: ${U}; --night: ${U}; --paper: ${P}; --gold: ${Y}; --teal: ${T}; --rust: #b8261f; --pink: ${C}; --lime: ${Y}; --lilac: ${K}; --edge: ${U}; --deep: ${P}; --cloth: ${P}; --thread: ${Y}; --satin: ${U}; --sheen: linear-gradient(#0000, #0000); --shout: "Titan One", Barlow, sans-serif; --sign: var(--shout); --pixel: Barlow, sans-serif; --logo: var(--shout); --clay: none; --lift: none; --lump: 0; color-scheme: light; }
${H} body { background: ${P}; color: ${K}; font-family: Barlow, sans-serif; }
${H} #print { display: none; } ${H} #hud::before { background: none !important; }
${H} :is(h1, h2, h3, .go, .button, #act, .ribbon b, .versus b, #info h3, .money, .shift, #banner, #area, #shout, dd, .cash, .chip, .pane, .night, .level, .round-card b, .row b, .route, .way, .ware b, .meet b, .him b, .move b, .extra, .mate b, .pick b)${N} { font-family: "Titan One", sans-serif !important; font-weight: 400 !important; letter-spacing: 0 !important; }
/* Headline type: blue with a coral ghost, like a plate that slipped */
${H} :is(h1, h2, h3)${N} { color: ${U} !important; text-shadow: 2.5px 2px 0 ${C} !important; -webkit-text-stroke: 0 !important; }
${H} :is(#banner, #area, #shout) { color: ${P} !important; -webkit-text-stroke: 0 !important; text-shadow: 3px 3px 0 ${C}, -2px -2px 0 ${K}, 2px -2px 0 ${K}, -2px 2px 0 ${K}, 2px 2px 0 ${K}, 0 -3px 0 ${K}, 0 3px 0 ${K}, 5px 5px 0 ${K} !important; }
${H} h1 small { color: ${K}; text-shadow: none; -webkit-text-stroke: 0; }
/* Labels on the game */
${H} :is(.money, .shift, .board, .count, #wet, #score, .door) { background: ${P} !important; color: ${U} !important; text-shadow: none !important; border: 0; border-radius: 0 !important; box-shadow: 3px 3px 0 ${C}; padding: 5px 9px 6px; transform: none; }
${H} .money { justify-self: start; font-size: 22px; } ${H} .shift { font-size: 17px; } ${H} .money small:empty { display: none; }
${H} :is(.money, .shift, .board, .count, #wet, #tally) :is(small, span, b) { color: ${K} !important; text-shadow: none !important; } ${H} .money small { font: 700 13px/1.1 Barlow, sans-serif; margin-top: 2px; min-height: 0; }
${H} .money small i.gone { opacity: .3; } ${H} .money small i { background-color: ${U}; } ${H}[data-game="platform"] .money small i { background: none; border-color: ${U}; }
${H} :is(#sub, #tip:not(.lump), #hint) { background: ${P} !important; color: ${K} !important; text-shadow: none !important; filter: none; border-radius: 0; } ${H} #tip b { color: ${U}; } ${H} #sub { width: fit-content; padding: 4px 9px; margin: 0 118px 6px 12px; } ${H}[data-game="fling"] #tip { width: fit-content; margin: auto; padding: 6px 10px; }
/* Blocks of ink */
${H} :is(.go:not(.quiet), .button:not(.quiet):not(:disabled), #act, .choices button:first-child, .main, #slam.go)${N} { ${slab(U, C, 5)} color: #fff !important; } ${H} #slam.go i { background: ${C} !important; } ${H} #slam.go:disabled { ${slab('#8d8a9c', C, 5)} color: #fff !important; } ${H} #slam.go:disabled span { color: ${P}; text-shadow: 1.5px 0 0 ${K}, -1.5px 0 0 ${K}, 0 1.5px 0 ${K}, 0 -1.5px 0 ${K}; }
${H} :is(.chip.gold, #cash, .pin.open) { ${slab(Y, C, 4)} color: ${K} !important; }
${H} :is(#act.cure, .coin.on, .gear.on, .card2.on, .rack.on, .look.on, #do.sure) { ${slab('#5fd0c6', C, 4)} color: ${K} !important; } ${H}[data-game="tower"] #next:not(:disabled) { ${slab('#5fd0c6', C, 4)} color: ${K} !important; }
${H} :is(.go.quiet, .button.quiet, .chip:not(.gold), .choices button:not(:first-child))${N} { ${slab(Y, C, 4)} color: ${K} !important; }
${H} :is(.go, .button):disabled { background: ${P} !important; border: 2.5px dashed ${U} !important; color: ${K} !important; box-shadow: none !important; }
${H} :is(.round, #pause) { ${slab(Y, C, 4)} color: ${K} !important; }
${H} :is(.ware, .job, .how, .rack:not(.on), .look:not(.on), .pin:not(.open), .level, .night, .reel, .sheet, .choice, .round-card, .keys div, .meet, .him:has(b), .newlook, .reveal, .paper, .route, .pick button, .mate, .lump:not(.on):not(#next):not(#pestle), .coin:not(.on), .seat, .person, .side, #tell, #cutin blockquote, #talk, .bubble:not(.money), #info, .habit, .pane, #counter, .sum li, #tip.lump)${N} { ${card()} color: ${K} !important; }
${H}[data-game="tower"] #tip { ${card()} color: ${K} !important; }
${H} :is(.ware, .job, .look, .rack, .level, .reel, .route, .meet, .person, .paper, #talk, #counter, blockquote, .choice, .night, .sheet, .pane, .keys div, .round-card, .seat, .habit, .mate, .row, .him, .newlook, .reveal, .pick button) :is(b, em, span, small, p, cite, h3)${N} { color: inherit; text-shadow: none !important; -webkit-text-stroke: 0; }
${H} :is(.ware em, .job em, .look em, .rack em, .level b, .keys b, #talk b, #cutin cite, #tray b, .card2 em, .back em, .night em, .sheet em, .choice em, .reel b, dd, .cash, .bubble.money, #tokens) { color: #b8261f !important; } ${H} :is(.ware, .job, .rack, .level, .night, .reel, .sheet, .choice, .round-card, .pane, .route, .way button):disabled { background: #dcd8d2 !important; opacity: 1; filter: none; box-shadow: none !important; }
${H} .bubble.zombie { background: #e6dc5e !important; } ${H} .bubble.pet { background: #ffc4be !important; } ${H} .bubble.money { text-shadow: 0 0 0 ${P}, 2px 0 0 ${P}, -2px 0 0 ${P}, 0 2px 0 ${P}, 0 -2px 0 ${P} !important; }
${H} :is(.night, .pane).done, ${H} .reel.done { background: ${Y} !important; } ${H} :is(.night, .pane, .reel).clean { box-shadow: 3px 3px 0 ${T} !important; }
/* Meters */
${H} .bar { height: 12px; background: ${P} !important; border: 2.5px solid ${U} !important; border-radius: 0 !important; } ${H} .bar i { background: ${T} !important; box-shadow: none !important; border-radius: 0 !important; } ${H} .bar.gold i { background: ${Y} !important; } ${H} .bar #rain { background: ${C} !important; }
${H} #slam:not(.go):not(#pad *) { border: 3px solid ${U} !important; border-radius: 50% !important; clip-path: none !important; background: ${P} !important; box-shadow: 4px 3px 0 ${C} !important; } ${H} #slam:not(.go) i { background: ${DOTS(C, 7, 2.6)}, ${Y} !important; } ${H} #slam:not(.go) span { color: ${K} !important; text-shadow: 1.5px 0 0 ${P}, -1.5px 0 0 ${P}, 0 1.5px 0 ${P}, 0 -1.5px 0 ${P} !important; font-size: 18px; } ${H} #slam:not(:disabled):not(.go):not(#pad *) { animation: none; background: ${Y} !important; }
${H}[data-game="runner"] #slam { border-radius: 0 !important; }
${H} #pad button { background: ${P} !important; border: 3px solid ${U} !important; color: ${U} !important; box-shadow: 4px 3px 0 ${C}; } ${H} #run button + button { border-left-width: 0 !important; } ${H} #pad #slam { background: ${Y} !important; } ${H} #pad button.on { background: ${U} !important; color: ${P} !important; }
${H} #stick { border: 3px solid ${P}; background: ${U}55; } ${H} #stick i { background: ${C}; border: 0; }
/* Sheets */
${H} :is(#panel.dim, #panel:not(.title):not(.bench):not(:has(.title)):not(:empty)) { background: ${DOTS('#ffd42e', 9, 2.5)}, ${P} !important; }
${H} .card { color: ${K}; } ${H} #panel.dim .card { background: ${P} !important; box-shadow: none !important; border-radius: 0; } ${H} body:has(#town) .card { ${card()} }
${H} .card :is(.quote, .label, .to, .no, p) { color: ${K}; text-shadow: none; } ${H} .upgrade { border-top: 2.5px solid ${U}; }
${H} .badges i.on, ${H} .earned li.on i { background: ${C}; } ${H} .needs li { background: #5fd0c6; color: ${K}; }
/* Trays */
${H} #tray, ${H} #show, ${H} #controls { background: ${P} !important; color: ${K}; box-shadow: none; border: 0; border-top: 4px solid ${U}; border-radius: 0; } ${H}[data-game="match"] #tray { background: none !important; border: 0; } ${H}[data-game="fling"] #tray { ${card()} }
${H} #tray p, ${H}[data-game="league"] #tip { color: ${K} !important; }
${H} #pestle { ${card(P, U)} color: ${K}; } ${H} #pestle i { background: ${Y} !important; } ${H} #pestle span { color: ${K} !important; text-shadow: none !important; } ${H} #pestle:not(:disabled) { background: ${Y} !important; }
${H}[data-game="tower"] #next :is(b, small, span) { color: ${K} !important; } ${H} #next:disabled { ${card()} color: ${K} !important; } ${H}[data-game="runner"] #next { ${card()} color: ${K} !important; font: 700 14px/1.2 Barlow, sans-serif; } ${H} .door { box-shadow: 3px 3px 0 ${C}; } ${H} .door b { color: ${U}; text-shadow: none; font-size: 18px; } ${H} #hinges i { box-shadow: none; background: ${T}; border-color: ${U}; } ${H} #hinges i.gone { background: none; }
${H} #stilts i { background: ${U}; border-color: ${U}; } ${H} #stilts i.gone { background: none; }
${H} .seed { background: ${P} !important; border: 2.5px solid ${U}; border-radius: 0; } ${H} .seed b { background: ${Y} !important; color: ${K}; font-family: Barlow, sans-serif; font-weight: 700; } ${H} #tray .seed b { color: ${K} !important; } ${H} .seed.on { border-color: ${C}; box-shadow: 0 0 0 3px ${C}; } ${H} .seed.poor b { background: #dcd8d2 !important; }
${H} #yard button { background: ${P} !important; border: 3px solid ${U}; box-shadow: 3px 3px 0 ${C}; } ${H} #yard button i { background: ${Y}; } ${H} #sione span { background: ${P}; color: ${K}; }
${H} #list li { background: ${P}; border: 2.5px solid ${T}; color: ${K}; } ${H} #list li:is(.done, .go) { background: #5fd0c6; }
${H} #do:not(.sure) { border: 3px solid ${U}; background: ${P}; color: ${K}; box-shadow: 4px 3px 0 ${C}; font-size: 18px; } ${H} #do.ready:not(.sure) { background: ${Y}; } ${H} .coin b { color: ${K}; background: ${P}; padding: 0 2px; right: 1px; }
/* League */
${H}[data-game="league"] :is(#night, #tokens) { background: ${P}; padding: 5px 8px; box-shadow: 3px 3px 0 ${C}; color: ${U} !important; text-shadow: none; } ${H} #night :is(b, small) { color: ${K}; text-shadow: none; } ${H} #tokens i { background: ${Y}; box-shadow: none; border: 2.5px solid ${U}; } ${H} #licence { background: ${P}; padding: 5px; } ${H} #licence i { background: ${T}; box-shadow: none; border-radius: 0; } ${H} #licence i.gone { background: #dcd8d2; } ${H} .tok { background: ${Y}; color: ${K} !important; border-radius: 0; } ${H} .person .name { background: ${P}e8; bottom: 0; left: 0; right: 0; padding: 2px 0; } ${H} .habit.on { background: ${Y} !important; }
/* Battle */
${H} #game { background: ${P}; } ${H} #controls { box-shadow: none; }
${H} .side header { font-size: 15px; } ${H} .side header em { color: #b8261f; } ${H} .blisters { background: ${P}; box-shadow: none; border: 2px solid ${U}; border-radius: 0; } ${H} .blisters i { background: ${T}; } ${H} .blisters i.gone { background: none; border: 2px solid ${U}66; } ${H} .grit i { background: ${U}33; } ${H} .grit i.on { background: ${C}; }
${H} .move { color: ${K} !important; } ${H} .move b { text-shadow: none; font-size: 15px; } ${H} .move small { text-shadow: none; } ${H} .move:nth-child(1) { ${print('#ff8f88', '#ffe88a', 5)} } ${H} .move:nth-child(2) { ${print('#aebbe6', '#ffd9d5', 5)} } ${H} .move:nth-child(3) { ${slab(Y, C, 5)} } ${H} .move em { background: ${K}; border-radius: 0; font-size: 16px; }
${H} .extra { ${card()} color: ${K} !important; font-size: 15px; } ${H} .extra.bag { ${slab('#5fd0c6', C, 4)} } ${H} .extra.sig:not(:disabled) { ${slab(U, C, 4)} color: #fff !important; } ${H} #tell small { color: ${K}; }
${H} #cutin { background: ${DOTS(U+'d0', 5, 1.75)}; } ${H} #cutin .band { background: ${DOTS('#ff625a', 10, 3.6)}, ${Y}; border-block: 5px solid ${U}; outline: 0; }
${H} .row:not(#hud .row) { ${card()} color: ${K}; }
/* Posters and page pictures */
${H} .title { position: relative; isolation: isolate; } ${H} .title > *:not(.him) { position: relative; z-index: 1; }
${H} .title { background: ${Y} var(--poster, none) 50% 0 / cover no-repeat !important; } ${H}:is([data-game="swipe"], [data-game="fling"], [data-game="runner"], [data-game="glide"]) .title { background: none !important; }
${H}[data-game="index"] .title { background: ${Y} url(assets/town/vista.webp) 50% 40% / cover no-repeat !important; } ${H}[data-game="battle"] .title { background: ${Y} url(assets/battle/title.webp) 50% 30% / cover no-repeat !important; }
${H} .title .front { background: none !important; } ${H} .title > .card, ${H} .title .doors { background: ${P} !important; border: 0 !important; border-top: 4px solid ${U} !important; border-radius: 0; box-shadow: 0 -5px 0 -1px ${C} !important; padding-top: 14px; color: ${K}; text-shadow: none !important; }
${H}[data-game="battle"] .title > .card:not(.foot) { width: fit-content; max-width: calc(100% - 24px); margin: calc(12px + env(safe-area-inset-top)) auto 0; padding: 8px 14px 10px; border: 0 !important; box-shadow: 4px 4px 0 ${C} !important; } ${H} .title .foot { width: 100%; } ${H} .title .doors > p { background: none; box-shadow: none; padding: 4px 0 0; } ${H} .title .doors { padding: 14px; } ${H} .title p { color: ${K}; text-shadow: none; } ${H} .title h1 { font-size: clamp(30px, 10.5vw, 60px); transform: none; filter: none; } ${H} .title :is(h1, h2) { filter: none; }
${H} .title .front > h1, ${H} .title .front > div > h1 { background: ${P}; padding: 6px 12px; }
${H} :is(.room, #map, #talk > canvas, .rack canvas, .meet canvas, .him canvas) { filter: ${PIC}; } ${H} #map#map { filter: ${MAP}; border-radius: 0; } ${H} :is(.room, #map, #talk > canvas) { border: 2.5px solid ${U}; }
@media (min-width: 700px) and (min-aspect-ratio: 1/1) {
  ${H} .title { display: flex; } ${H} .title > .card:not(.foot) { border: 3px solid ${U} !important; box-shadow: 6px 6px 0 ${C} !important; padding: 22px 24px 26px; margin-block: auto; }
  ${H}:is([data-game="siege"], [data-game="garden"], [data-game="league"], [data-game="tower"], [data-game="match"], [data-game="chase"]) .title { background: linear-gradient(90deg, #0000 54%, ${U} 54% calc(54% + 4px), ${C} 0 calc(54% + 9px), #0000 0), var(--poster) 0 12% / 54% auto no-repeat, ${DOTS('#ff625a', 14, 3.4)}, ${Y} !important; }
  ${H}:is([data-game="siege"], [data-game="garden"], [data-game="league"], [data-game="tower"], [data-game="match"], [data-game="chase"], [data-game="fling"], [data-game="swipe"], [data-game="runner"], [data-game="glide"]) .title > .card { width: min(40%, 480px); margin: auto 3% auto auto; }
  ${H}:is([data-game="stealth"], [data-game="platform"]) .title { background: linear-gradient(90deg, #0000 calc(46% - 9px), ${C} 0 calc(46% - 4px), ${U} 0 46%, #0000 0), var(--poster) 100% 8% / 54% auto no-repeat, ${DOTS('#ff625a', 14, 3.4)}, ${Y} !important; } ${H}:is([data-game="stealth"], [data-game="platform"]) .title > .card { width: min(40%, 480px); margin: auto auto auto 3%; }
  ${H} .title::before { display: none; } ${H} .title h1 { font-size: clamp(28px, 3.7vw, 54px); } ${H}[data-game="battle"] .title { display: flex; } ${H}[data-game="battle"] .title > .foot > * { max-width: 420px; margin-inline: auto; } ${H}[data-game="index"] .title .front { width: 100%; }
}
@media (min-width: 700px) and (max-aspect-ratio: 1/1) { ${H} .title > .card { width: 100%; padding-inline: 12%; } ${H} .title::before { display: none; } }
/* Shops, lists and the ends of rounds */
${H} .card .go${N} { font-size: 22px; line-height: 1.05; padding: 8px 16px 12px 12px; } ${H} .card .go.quiet${N} { font-size: 18px; } ${H} .row .end { color: #b8261f !important; text-shadow: none !important; } ${H} .row:disabled { filter: none; background: #dcd8d2 !important; box-shadow: none !important; } ${H} .row:disabled .face { filter: brightness(0) opacity(.6); }
${H} .route b { background: ${U}; color: ${P} !important; border-radius: 0; } ${H} .route.done b { background: ${Y}; color: ${K} !important; } ${H} .route.perfect { box-shadow: 3px 3px 0 ${T} !important; }
${H} .way { border: 2.5px solid ${U}; border-radius: 0; box-shadow: 3px 3px 0 ${C}; color: ${P}; text-shadow: 2px 2px 0 ${K}, -2px 2px 0 ${K}, 2px -2px 0 ${K}, -2px -2px 0 ${K}, 0 2px 0 ${K}, 0 -2px 0 ${K}, 2px 0 0 ${K}, -2px 0 0 ${K}; } ${H} .way button { background: ${P} !important; color: ${K} !important; border: 2.5px solid ${U} !important; border-radius: 0; box-shadow: none; text-shadow: none; } ${H} .way button.done { background: ${Y} !important; } ${H} .way button.clean { background: #5fd0c6 !important; }
${H} .marks i { background: ${P}; border-color: ${U}; } ${H} .marks i.on { background: linear-gradient(90deg, ${T} 50%, ${P} 50%); } ${H} .stamps i { background: ${P} !important; border: 1.5px solid ${U}; border-radius: 0; color: ${K}; font-family: Barlow, sans-serif; font-weight: 700; } ${H} .stamps i.got { background: #5fd0c6 !important; color: ${K}; }
${H} .badges i { border-color: ${U}; } ${H} .badges i.on { background: ${Y}; } ${H} .earned li { opacity: 1; color: #56526e; } ${H} .earned li.on { color: ${K}; } ${H} .earned li i { border-color: ${U}; } ${H} .pips i { background: ${P}; border-color: ${U}; } ${H} .pips i.on { background: ${T}; } ${H} .me { background: ${C}; border-color: ${P}; border-radius: 50%; box-shadow: 0 0 0 2.5px ${K}; }
${H} .tok { background: ${Y} !important; color: ${K} !important; } ${H} .modes a { border-radius: 0; } ${H} .card :is(.quote, .label) { color: ${K}; } ${H} #info .line { color: ${K}; } ${H} #info .med { color: #0a655d; } ${H} #info .x { color: ${K}; } ${H} #info .face, ${H} .person, ${H} .seat { background: ${DOTS('#ffd42e', 9, 2.4)}, ${P} !important; } ${H} .hab { filter: none !important; } ${H} .person.poor { filter: none; opacity: .55; } ${H} .stars { color: ${K}; background: ${Y}; text-shadow: none; bottom: 0; padding: 1px 0; }
${H} .seat.drop, ${H} .person.drop, ${H} .seat.picked, ${H} .person.picked { border-color: ${C} !important; box-shadow: 0 0 0 3px ${C} !important; } ${H} :is(.gear, .card2).poor { filter: none; } ${H} :is(.gear, .card2).poor .pic { opacity: .4; } ${H} .gear.fresh::after { background: ${C}; color: ${K}; border-radius: 0; }
${H} .board.late { ${slab(C, U, 4)} color: ${K} !important; animation: none; } ${H} #next.near { background: ${Y} !important; } ${H} #counter .down { background: ${U}; } ${H} #counter .down span { color: ${Y}; } ${H} #counter .purse .coin { background: ${P}; }
${H} #tray:empty, ${H} #panel:empty { visibility: hidden; } ${H} #speed { ${card()} color: ${K} !important; border-radius: 0 !important; } ${H} #speed:is(.on, [aria-pressed="true"]) { background: ${Y} !important; } ${H} .newlook .him { background-color: #0000; }
/* The flask, and the big scene: a poster pulled in four inks */
${H} #legend-go { opacity: 1; filter: none; } ${H} #legend-go .glass { fill: ${P} !important; } ${H} #legend-go .dose { fill: ${T} !important; } ${H} #legend-go .rim { stroke: ${U} !important; stroke-width: 3.6; } ${H} #legend-go svg { filter: drop-shadow(3px 3px 0 ${C}); } ${H} #legend-go.full { background: ${Y}; border: 3px solid ${U}; border-radius: 50%; box-shadow: 4px 4px 0 ${C}; } ${H} #legend-go.full svg { filter: none; padding: 7px; box-sizing: border-box; }
${H} #legend#legend { --l-ink: ${K}; --l-edge: ${U}; --l-colour: ${P}; --l-font: "Titan One", sans-serif; --l-case: none; --l-back: ${DOTS('#ff625a', 16, 4.6)}, ${Y}; --l-slab: ${C}; --l-lines: repeating-linear-gradient(94deg, #0000 0 38px, ${U}66 38px 41px, #0000 41px 97px, ${Y}aa 97px 105px); }
${H} #legend#legend .veil { background: ${DOTS('#ff625a', 16, 4.6)}, ${Y}; } ${H} #legend#legend .veil::after, ${H} #legend#legend::after { display: none; }
${H} #legend#legend .line { width: fit-content; max-width: calc(100% - 28px); margin: 0 auto; padding: 8px 15px 9px; background: ${P}; color: ${K}; border: 3px solid ${U}; border-radius: 0; box-shadow: 4px 4px 0 ${C}; font: 700 clamp(20px, 5.4vw, 32px)/1.15 Barlow, sans-serif; text-shadow: none; -webkit-text-stroke: 0; transform: none; }
${H} #legend#legend .name { font-family: "Titan One", sans-serif; font-weight: 400; background: none; border: 0; color: ${P}; -webkit-text-stroke: 0; text-shadow: none; } ${H} #legend#legend .name span { background: none; border: 0; outline: 0; border-radius: 0; box-shadow: none; padding: 0 .06em; color: ${P}; -webkit-text-stroke: 0; text-shadow: 3px 0 0 ${U}, -3px 0 0 ${U}, 0 3px 0 ${U}, 0 -3px 0 ${U}, 2px 2px 0 ${U}, -2px 2px 0 ${U}, 2px -2px 0 ${U}, -2px -2px 0 ${U}, 7px 7px 0 ${C}, 4px 4px 0 ${U}; } ${H} #legend#legend .name span:nth-child(2) { color: ${Y}; } ${H} #legend#legend .name span:last-child { color: #7fe3da; }
/* Battle */
${H}[data-game="battle"] body { background: ${DOTS('#ff625a', 14, 3.4)}, ${Y}; } ${H} .stuck { background: linear-gradient(#0000, ${P} 26%); } ${H} .versus { border-bottom: 4px solid ${U}; } ${H} #pops .ribbon { background: ${T}; border-block: 5px solid ${U}; box-shadow: 0 6px 0 ${C}; } ${H} #pops .ribbon::after { display: none; } ${H} #pops b { color: ${P}; -webkit-text-stroke-color: ${K}; font-family: "Titan One", sans-serif; } ${H} #pops b.heal { color: #7fe3da; } ${H} #wash.hurt { background: radial-gradient(#ff625a00 25%, ${C} 95%); }
${H} #ring i { border-color: ${P}; box-shadow: 0 0 0 3px ${U}, inset 0 0 0 3px ${U}; } ${H} #ring b { border-color: ${Y}; filter: drop-shadow(0 0 1px ${K}) drop-shadow(0 0 1px ${K}); } ${H} #ring.brace b { border-color: #7fe3da; } ${H}[data-game="battle"] #place::after { content: ""; position: absolute; inset: 0; background: linear-gradient(${P}66 40%, ${P}b8 62%); } ${H} :is(#cutin .who, .big) { filter: none !important; } ${H} :is(.owner, .pet) { filter: drop-shadow(1.5px 1.5px 0 ${P}) drop-shadow(-1.5px -1.5px 0 ${P}) !important; } ${H} .pet.shiny { filter: drop-shadow(0 0 1px ${P}) drop-shadow(3px 3px 0 ${T}) !important; } ${H} .pet.charged { filter: drop-shadow(4px 3px 0 ${Y}) !important; animation: none; }
/* Staff room */
${S} body { background: ${DOTS('#ffd42e', 9, 2.2)} fixed, ${P}; } ${S} small { color: #56526e; } ${S} .lead { color: ${K}; } ${S} body > header { background: none; border: 0; } ${S} body > header h1 { font-size: clamp(16px, 4.8vw, 25px); } ${S} #cash { padding: 7px 12px 9px 9px; font-size: 16px; }
${S} #room > h2, ${S} .lead { background: ${P}; width: fit-content; padding: 2px 8px; margin-left: -8px; }
${S} #doors { background: ${P}; border-top: 4px solid ${U}; } ${S} #doors a { color: ${U}; } ${S} #doors a + a { border-left: 2px solid ${U}; } ${S} #doors a[aria-current="page"] { background: ${U}; color: #fff; } ${S} #doors .fresh::after { background: ${C}; border: 2px solid ${K}; }
${S} :is(.script, .badge, dialog) { ${card()} color: ${K} !important; } ${S} .script { box-shadow: 5px 5px 0 ${C} !important; } ${S} .script > header { border-color: ${T}; } ${S} .script > header b { color: #0a655d; } ${S} :is(.script, .badge) :is(p, small) { color: #56526e !important; } ${S} .script h3 { font: 400 21px/1.15 "Titan One", sans-serif !important; } ${S} .script .go { min-height: 50px; } ${S} .script .filled { color: #b8261f; border-color: #b8261f; border-radius: 0; background: ${P}; font-family: "Titan One", sans-serif; font-weight: 400; opacity: 1; }
${S} .new { background: ${C} !important; color: ${K} !important; border-radius: 0; } ${S} .card:not(dialog .card) { ${slab(T, C, 6)} background-color: #0000 !important; color: ${K} !important; padding: 18px 22px 24px 18px; } ${S} .card h3 { color: ${P} !important; text-shadow: 2.5px 2px 0 ${K} !important; } ${S} .card p { color: ${K} !important; font-weight: 700; }
${S} .card li { border: 2.5px dashed ${K}; color: ${K}; background: #5fd0c6; } ${S} .card li.on { border: 0; background-color: #0000; }
${S} .stage { border-block: 4px solid ${U}; background: ${DOTS('#ff625a', 16, 4.6)}, ${Y}; } ${S} .stage::before { inset: auto 0 0; height: 15%; background: ${U}; } ${S} .stage img { filter: none; } ${S} .stage.locked img { filter: brightness(0) opacity(.82); } ${S} .stage.lit::after { background: radial-gradient(circle at 50% 45%, ${P}, #0000 65%); }
${S} .badge .how { background: none !important; border: 0 !important; box-shadow: none !important; } ${S} .turn { ${card()} color: ${U} !important; } ${S} .label h3 { color: ${U}; } ${S} .label { background: ${P}; } ${S} .label .how { background: none !important; border: 0 !important; box-shadow: none !important; } ${S} .rail { scrollbar-color: ${U} #0000; } ${S} .rail button { ${card(Y)} box-shadow: none !important; } ${S} .rail .locked { background: #dcd8d2 !important; } ${S} .rail .locked i { filter: brightness(0) opacity(.7); } ${S} .rail [aria-pressed="true"] { box-shadow: 0 0 0 3px ${C} !important; } ${S} .rail .new { bottom: 0; right: 0; }
${S} .badge::before { background: ${U}; border-radius: 0; } ${S} .badge .kind { color: #0a655d; } ${S} .badge.leads { box-shadow: 0 0 0 4px ${Y}, 6px 6px 0 4px ${C} !important; } ${S} .badge.locked { background: #e6e1d8 !important; } ${S} .badge.locked .kind { color: #56526e; } ${S} .badge.locked .mug { filter: brightness(0) opacity(.75); } ${S} .badge .mug { background-color: #0000; }
${S} .jobs button { ${card()} box-shadow: none !important; color: ${U} !important; } ${S} .jobs [aria-pressed="true"] { background: ${U} !important; color: #fff !important; }
${S} body[data-room="trophies"] h3 { color: ${U}; background: ${P}; width: fit-content; padding: 0 8px; margin-left: -8px; } ${S} .shelf { background: ${P}; border: 2.5px solid ${U}; border-radius: 0; box-shadow: 4px 4px 0 ${C}; } ${S} .cup { color: ${K}; } ${S} .cup b { border-top: 4px solid ${U}; } ${S} .cup.locked i { filter: brightness(0) opacity(.42); } ${S} .cup.locked b { color: #56526e; }
${S} dialog::backdrop { background: ${U}cc; } ${S} dialog:not(.howto, .styles) li { background: ${P}; border: 2px solid ${U}; border-radius: 0; } ${S} dialog li.on small { color: #0a655d; } ${S} dialog:not(.howto, .styles) h3 { color: ${U}; }
${S} #news { ${slab('#5fd0c6', C, 5)} color: ${K}; border-radius: 0; padding: 12px 20px 16px 16px; } ${S} .bar { border-radius: 0; }
@media (max-height: 480px) and (min-width: 560px) { ${S} body > header { background: ${P}; border-bottom: 4px solid ${U}; } ${S} #doors { background: none; border: 0; } }
`;
const PAINTS = { paper: '#f4efe4', ink: '#1b1840', line: '#1f3b96', soft: '#ffe98f', glow: '#ffd42e', onGlow: '#1b1840', red: '#b8261f', teal: '#04796f', font: '"Titan One", Barlow, sans-serif', weight: 400, round: '0', shade: '4px 4px 0 #ff625a', wall: 'radial-gradient(circle, #ff625a 2.6px, #0000 3.2px) 0 0 / 12px 12px, #ffd42e' };
export default {
  id: 'riso', name: 'Corner Store Riso', ground: '#8d8a9c', calm: false, base: 'paper',
  blurb: 'A small-press zine in coral, blue and yellow ink, printed slightly out of line.',
  css: CSS + sharedCss('riso', PAINTS),
  textures: { stock },
  passes: [
    { name: 'mean', scale: .125, frag: `void main(){ vec2 t=1./uSize*.25; vec4 s=vec4(0); for(int i=0;i<4;i++){ vec2 d=vec2(i%2==0?-1.:1.,i<2?-1.:1.)*t; s+=vec4(texture(uSmooth,uv+d).rgb,min(1.,texture(uFlow,uv+d).a*1.5)); } o=s/4.; }` },
    { name: 'wide0', scale: .125, frag: WIDE('mean', 'vec2(1,0)') },
    { name: 'wide', scale: .125, frag: WIDE('wide0', 'vec2(0,1)') },
    { name: 'flat0', scale: .5, frag: FLAT('uSmooth', '1.6') },
    { name: 'flatter', scale: .5, frag: FLAT('flat0', '1.8') },
    { name: 'final', frag: SEP + `
      float dots(vec2 p, float a, float pitch, float d, float aa){ float s=sin(a), c=cos(a); vec2 q=mat2(c,-s,s,c)*p/pitch*3.14159; float f=.5+.25*(cos(q.x*2.)+cos(q.y*2.)); return smoothstep(1.-d-aa,1.-d+aa,f*.92+.04); }
      void main(){
      vec2 p=gl_FragCoord.xy/uPx, e=uPx/uRes; vec3 st=texture(stock,p/256.).rgb, st2=texture(stock,p/211.+.37).rgb;
      vec2 mc=vec2(1.1,-.7)*e, my=vec2(-1.2,-.9)*e;
      vec4 wa=texture(wide,uv); vec3 w=wa.rgb; float busy=smoothstep(.20,.42,wa.a);
      if(uPic<.5){ PL=max(plan(w),max(max(plan(texture(wide,uv+vec2(70,0)*e).rgb),plan(texture(wide,uv-vec2(70,0)*e).rgb)),max(plan(texture(wide,uv+vec2(0,70)*e).rgb),plan(texture(wide,uv-vec2(0,70)*e).rgb)))); w=mix(w,vec3(.90,.87,.82),PL); }
      float edge=smoothstep(.10,.32,texture(uFlow,uv).a);   // small figures keep their drawing, big shapes go flat
      vec3 cb=texture(uSmooth,uv).rgb, cc=mix(texture(flatter,uv+mc).rgb,texture(uSmooth,uv+mc).rgb,edge), cy=mix(texture(flatter,uv+my).rgb,texture(uSmooth,uv+my).rgb,edge);
      vec3 fine=(texture(uFrame,uv+vec2(.4,.4)*e).rgb+texture(uFrame,uv+vec2(-.4,.4)*e).rgb+texture(uFrame,uv+vec2(.4,-.4)*e).rgb+texture(uFrame,uv-vec2(.4,.4)*e).rgb)*.25; cb=mix(cb,fine,.55*edge);
      float gr=sick(cb,w), gy=sick(cy,w), gc=sick(cc,w); vec4 ib=ink(cb,w), ic=ink(cc,w), iy=ink(cy,w); float tm=med(cb,w), t=max(med(fine,w),tm*(1.-smoothstep(.0,.25,luma(cb)-luma(fine))));
      float C=step5(ic.x)*(1.-med(cc,w))*(1.-gc), Y=step5(iy.y)*(1.-med(cy,w)), B=step5(ib.z)*(1.-max(t,tm))*(1.-gr); Y=max(Y,gy);
      // Ploughed ground at night: a soft swell of dots, not every ridge.
      vec3 cm=texture(mean,uv).rgb, hm=hsv(cm); float lm=mix(luma(cm),luma(wa.rgb),.55), soil=(1.-smoothstep(.10,.36,luma(w)))*(1.-PL)*bump(hm.y,.13,.18,.40,.50)*bump(hm.z,.08,.14,.52,.60)*smoothstep(.55,.58,hm.x)*(1.-smoothstep(.55,.66,hsv(cb).z))*(1.-uPic);
      B=mix(B,1.-.42*smoothstep(.22,.38,lm),soil); C=mix(C,.75*(1.-smoothstep(.18,.25,lm)),soil); Y*=1.-soil;
      // the key plate also carries thin drawn lines
      float line=smoothstep(.10-.05*max(gr,uPic),.26-.10*max(gr,uPic),luma(cb)-luma(fine))*(1.-t)*(1.-.5*busy); B=max(B,line); float gap=smoothstep(.09,.22,luma(fine)-luma(cb))*(1.-.8*busy*(1.-smoothstep(.75,.9,luma(fine)))); B*=1.-gap; C*=1.-gap; Y*=1.-gap*(1.-smoothstep(.2,.4,hsv(fine).y));
      float ac=dots(p,.26,3.9,C,.10), ab=dots(p,1.31,3.6,B,.10), yg=mix(hash(floor(p*1.25)+3.),st.r,.35), ay=smoothstep(yg-.22,yg+.22,Y*1.1-.02);
      ac=mix(ac,1.,smoothstep(.9,.99,C)); ab=mix(ab,1.,smoothstep(.9,.99,B)); ay=mix(ay,1.,smoothstep(.9,.99,Y));
      ac*=step(.02,C); ab*=step(.02,B); ay*=step(.02,Y);
      // ink that never sits quite evenly
      float pin=smoothstep(.93,.97,st2.r), pin2=smoothstep(.94,.98,st.r);
      ac*=(.80+.2*st.g)*(1.-.55*pin); ab*=(.84+.16*st2.g)*(1.-.5*pin2); ay*=.9+.1*st2.g; ay*=mix(.72,1.,smoothstep(.3,.7,Y)); float at=max(t,.0)*(.86+.14*st.g)*(1.-.4*pin); float ag=mix(.42,.95,dots(p,.79,3.7,.46,.12))*gr*(1.-t);
      vec2 m=min(p,uRes/uPx-p); float inked=max(uPic,smoothstep(3.2,4.4,min(m.x,m.y)+1.6*(noise(p/9.)-.5)+(st.r-.5))); ac*=inked; ab*=inked; ay*=inked; at*=inked; ag*=inked;   // the inks stop short of the edge of the sheet
      vec3 o3=vec3(.955,.938,.895)*(.965+.06*st.b);
      o3*=mix(vec3(1),vec3(1.,.83,.16),ay); o3*=mix(vec3(1),vec3(1.,.38,.35),ac); o3*=mix(vec3(1),vec3(.13,.24,.60),ab); o3*=mix(vec3(1),vec3(.02,.66,.62),max(at,ag));
      o=vec4(o3,1); }` },
  ],
};
