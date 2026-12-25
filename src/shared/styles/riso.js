// Corner Store Riso: three spot inks and a teal, printed one after the other on uncoated stock.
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
float med(vec3 c, vec3 w){ vec3 a=c-luma(c), b=w-luma(w); return min(1.,teal(c)*2.2)*smoothstep(.68,.80,max(c.g,c.b))*smoothstep(.06,.17,length(a-b)); }
float bump(float x, float a, float b, float c, float d){ return smoothstep(a,b,x)*(1.-smoothstep(c,d,x)); }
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
  i.x+=(1.-smoothstep(.04,.14,v))*.8;                                       // black is blue with coral over it
  i.y+=cream*(1.-s)*.45*smoothstep(.5,.8,h.z); i.z+=(1.-cream)*(1.-s)*.20*smoothstep(.6,.8,h.z);   // pale skies and walls still get a tint, so the coat is the only bare paper
  return vec4(mix(clamp(i,0.,1.),vec3(0),bare),bare); }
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
// Pictures that live in the page: pressed into the same few inks, with the red plate nudged.
const PIC = uri(`<svg xmlns="http://www.w3.org/2000/svg"><filter id="k" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation=".45"/><feColorMatrix values="1.05 0 0 0 0 .24 .84 0 0 0 0 .04 1.02 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="1.1"/><feFuncG type="linear" slope="1.13"/><feFuncB type="linear" slope="1.16"/></feComponentTransfer><feComponentTransfer result="q"><feFuncR type="discrete" tableValues=".12 .15 .30 .66 .98 .97 .957"/><feFuncG type="discrete" tableValues=".20 .34 .42 .64 .84 .92 .937"/><feFuncB type="discrete" tableValues=".42 .37 .34 .36 .78 .88 .894"/></feComponentTransfer><feColorMatrix in="q" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r"/><feOffset in="r" dx="1.2" dy=".8" result="r2"/><feColorMatrix in="q" values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0" result="gb"/><feBlend in="r2" in2="gb" mode="screen"/><feComposite in2="SourceAlpha" operator="in"/></filter></svg>`).replace(/"\)$/, '#k")');
// The far view is one tone picture run through the inks: blue, coral, yellow, bare paper.
const FAR = uri(`<svg xmlns="http://www.w3.org/2000/svg"><filter id="k" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation="1.1"/><feColorMatrix values=".5 .6 .1 0 0 .5 .6 .1 0 0 .5 .6 .1 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="discrete" tableValues=".12 .12 .13 .22 .60 1 1"/><feFuncG type="discrete" tableValues=".20 .22 .24 .33 .32 .42 .52"/><feFuncB type="discrete" tableValues=".50 .56 .60 .68 .50 .38 .38"/></feComponentTransfer></filter></svg>`).replace(/"\)$/, '#k")');
const H = 'html[data-restyle="riso"]';
const CSS = `
${H} { --ink: ${K}; --plum: ${U}; --night: ${U}; --paper: ${P}; --gold: ${Y}; --teal: ${T}; --rust: #b8261f; --pink: ${C}; --lime: ${Y}; --lilac: ${K}; --edge: ${U}; --deep: ${P}; --cloth: ${P}; --thread: ${Y}; --satin: ${U}; --sheen: linear-gradient(#0000, #0000); --shout: "Titan One", Barlow, sans-serif; --sign: var(--shout); --pixel: Barlow, sans-serif; --logo: var(--shout); --clay: none; --lift: none; --lump: 0; color-scheme: light; }
${H} body { background: ${P}; color: ${K}; font-family: Barlow, sans-serif; }
${H} #print { display: none; } ${H} #hud::before { background: none !important; }
${H} :is(h1, h2, h3, .go, .button, #act, .money, .shift, #banner, #area, #shout, dd, .cash, .chip, .pane, .night, .level, .round-card b) { font-family: "Titan One", sans-serif !important; font-weight: 400 !important; letter-spacing: 0 !important; }
/* Headline type: blue with a coral ghost, like a plate that slipped */
${H} :is(h1, h2, h3) { color: ${U} !important; text-shadow: 2.5px 2px 0 ${C} !important; -webkit-text-stroke: 0 !important; }
${H} :is(#banner, #area, #shout) { color: ${P} !important; -webkit-text-stroke: 0 !important; text-shadow: 3px 3px 0 ${C}, -2px -2px 0 ${K}, 2px -2px 0 ${K}, -2px 2px 0 ${K}, 2px 2px 0 ${K}, 0 -3px 0 ${K}, 0 3px 0 ${K}, 5px 5px 0 ${K} !important; }
${H} h1 small { color: ${K}; text-shadow: none; -webkit-text-stroke: 0; }
/* Labels on the game */
${H} :is(.money, .shift, .board, .count, #wet, #score, .door) { background: ${P} !important; color: ${U} !important; text-shadow: none !important; border: 0; border-radius: 0 !important; box-shadow: 3px 3px 0 ${C}; padding: 5px 9px 6px; transform: none; }
${H} .money { justify-self: start; font-size: 22px; } ${H} .shift { font-size: 17px; } ${H} .money small:empty { display: none; }
${H} :is(.money, .shift, .board, .count, #wet, #tally) :is(small, span, b) { color: ${K} !important; text-shadow: none !important; } ${H} .money small { font: 700 13px/1.1 Barlow, sans-serif; margin-top: 2px; min-height: 0; }
${H} .money small i.gone { opacity: .3; } ${H} .money small i { background-color: ${U}; } ${H}[data-game="platform"] .money small i { background: none; border-color: ${U}; }
${H} :is(#sub, #tip:not(.lump), #hint) { background: ${P} !important; color: ${K} !important; text-shadow: none !important; filter: none; border-radius: 0; } ${H} #tip b { color: ${U}; } ${H} #sub { width: fit-content; padding: 4px 9px; margin: 0 118px 6px 12px; } ${H}[data-game="fling"] #tip { width: fit-content; margin: auto; padding: 6px 10px; }
/* Blocks of ink */
${H} :is(.go:not(.quiet), .button:not(.quiet):not(:disabled), #act, .choices button:first-child, .pin.open, .main, #slam.go) { ${print(U, C, 5)} color: #fff !important; }
${H} :is(.chip.gold, #cash) { ${slab(Y, C, 4)} color: ${K} !important; }
${H} :is(#act.cure, .coin.on, .gear.on, .card2.on, .rack.on, .look.on, #do.sure) { ${slab('#5fd0c6', C, 4)} color: ${K} !important; } ${H}[data-game="tower"] #next:not(:disabled) { ${slab('#5fd0c6', C, 4)} color: ${K} !important; }
${H} :is(.go.quiet, .button.quiet, .chip:not(.gold), .choices button:not(:first-child)) { ${slab(Y, C, 4)} color: ${K} !important; }
${H} :is(.go, .button):disabled { background: ${P} !important; border: 2.5px dashed ${U} !important; color: ${K} !important; box-shadow: none !important; }
${H} :is(.round, #pause) { ${slab(Y, C, 4)} color: ${K} !important; }
${H} :is(.ware, .job, .how, .rack:not(.on), .look:not(.on), .pin:not(.open), .level, .night, .reel, .sheet, .choice, .round-card, .keys div, .meet, .him:has(b), .newlook, .reveal, .paper, .pick button, .mate, .lump:not(.on):not(#next):not(#pestle), .coin:not(.on), .seat, .person, .side, #tell, #cutin blockquote, #talk, .bubble:not(.money), #info, .habit, .pane, #counter, .sum li, #tip.lump) { ${card()} color: ${K} !important; }
${H}[data-game="tower"] #tip { ${card()} color: ${K} !important; }
${H} :is(.ware, .job, .look, .rack, .level, .reel, .meet, .person, .paper, #talk, #counter, blockquote, .choice, .night, .sheet, .pane, .keys div, .round-card, .seat, .habit, .mate, .row) :is(b, em, span, small, p, cite, h3) { color: inherit; text-shadow: none !important; -webkit-text-stroke: 0; }
${H} :is(.ware em, .job em, .look em, .rack em, .level b, .keys b, #talk b, #cutin cite, #tray b, .card2 em, .back em, .night em, .sheet em, .choice em, .reel b, dd, .cash, .bubble.money, #tokens) { color: #b8261f !important; } ${H} :is(.ware, .job, .rack, .level, .night, .reel, .sheet, .choice, .round-card, .pane):disabled { background: #dcd8d2 !important; opacity: 1; filter: none; box-shadow: none !important; }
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
${H} #game { background: ${P}; } ${H}[data-game="battle"] #restyled { opacity: 0; } ${H} #controls { box-shadow: none; }
${H} .side header { font-size: 15px; } ${H} .side header em { color: #b8261f; } ${H} .blisters { background: ${P}; box-shadow: none; border: 2px solid ${U}; border-radius: 0; } ${H} .blisters i { background: ${T}; } ${H} .blisters i.gone { background: none; border: 2px solid ${U}66; } ${H} .grit i { background: ${U}33; } ${H} .grit i.on { background: ${C}; }
${H} .move { color: ${K} !important; } ${H} .move b { text-shadow: none; font-size: 15px; } ${H} .move small { text-shadow: none; } ${H} .move:nth-child(1) { ${print('#ff8f88', '#ffe88a', 5)} } ${H} .move:nth-child(2) { ${print('#aebbe6', '#ffd9d5', 5)} } ${H} .move:nth-child(3) { ${slab(Y, C, 5)} } ${H} .move em { background: ${K}; border-radius: 0; font-size: 16px; }
${H} .extra { ${card()} color: ${K} !important; font-size: 15px; } ${H} .extra.bag { ${slab('#5fd0c6', C, 4)} } ${H} .extra.sig:not(:disabled) { ${print(U, C, 4)} color: #fff !important; } ${H} #tell small { color: ${K}; }
${H} #cutin { background: ${U}cc; } ${H} #cutin .band { background: ${DOTS('#ff625a', 10, 3.6)}, ${Y}; border-block: 5px solid ${U}; outline: 0; }
${H} .row:not(#hud .row) { ${card()} color: ${K}; }
/* Posters and page pictures */
${H} .title { position: relative; isolation: isolate; } ${H} .title > *:not(.him) { position: relative; z-index: 1; }
${H}:not([data-game="swipe"], [data-game="fling"], [data-game="runner"]) .title { background: ${Y} !important; } ${H}:is([data-game="swipe"], [data-game="fling"], [data-game="runner"]) .title { background: none !important; }
${H}[data-game="index"] .title { --poster: url(assets/town/vista.webp); } ${H}[data-game="battle"] .title { --poster: url(assets/battle/title.webp); }
${H}:not([data-game="glide"]) .title::before { content: ""; position: absolute; inset: 0 !important; background: var(--poster) 50% 0 / cover no-repeat; filter: ${PIC}; -webkit-mask: none !important; mask: none !important; }
${H} .title .front { background: none !important; } ${H} .title .foot { background: ${P}; padding-top: 16px; } ${H} .title > .card, ${H} .title .doors { background: ${P} !important; border-top: 4px solid ${U} !important; padding-top: 14px; color: ${K}; text-shadow: none !important; } ${H} .title .doors { padding: 14px; } ${H} .title p { color: ${K}; text-shadow: none; } ${H} .title h1 { font-size: clamp(30px, 10.5vw, 60px); transform: none; filter: none; } ${H} .title :is(h1, h2) { filter: none; }
${H} .title .front > h1, ${H} .title .front > div > h1 { background: ${P}; padding: 6px 12px; }
${H}[data-game="battle"] #place { filter: ${FAR}; } ${H} :is(.owner, .pet, #queue i, #cutin .who, .versus, .him:not(:has(b)), .seed img, .meet img, .reveal img, .gear .pic, .card2 .pic, .icon, #yard img, .person .pic, .seat .pic, .crowd .pic, .room, .rack canvas, #map, #talk > canvas, .look img, #pestle img, .meet .pic, #who .pic, .meet canvas) { filter: ${PIC}; } ${H} :is(.room, #map, #talk > canvas) { border: 2.5px solid ${U}; }
@media (min-width: 700px) { ${H} .title > .card { border: 3px solid ${U} !important; } }
`;
export default {
  id: 'riso', name: 'Corner Store Riso', calm: false, base: 'paper',
  blurb: 'A small-press zine in coral, blue and yellow ink, printed slightly out of line.',
  css: CSS,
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
      vec3 cb=texture(uSmooth,uv).rgb, cc=texture(flatter,uv+mc).rgb, cy=texture(flatter,uv+my).rgb;
      vec3 fine=(texture(uFrame,uv+vec2(.4,.4)*e).rgb+texture(uFrame,uv+vec2(-.4,.4)*e).rgb+texture(uFrame,uv+vec2(.4,-.4)*e).rgb+texture(uFrame,uv-vec2(.4,.4)*e).rgb)*.25;
      vec4 ib=ink(cb,w), ic=ink(cc,w), iy=ink(cy,w); float tm=med(cb,w), t=max(med(fine,w),tm*(1.-smoothstep(.0,.25,luma(cb)-luma(fine))));
      float C=step5(ic.x)*(1.-med(cc,w)), Y=step5(iy.y)*(1.-med(cy,w)), B=step5(ib.z)*(1.-max(t,tm));
      // the key plate also carries thin drawn lines
      float line=smoothstep(.10,.26,luma(cb)-luma(fine))*(1.-t)*(1.-.5*busy); B=max(B,line); float gap=smoothstep(.09,.22,luma(fine)-luma(cb))*(1.-.8*busy*(1.-smoothstep(.75,.9,luma(fine)))); B*=1.-gap; C*=1.-gap; Y*=1.-gap*(1.-smoothstep(.2,.4,hsv(fine).y));
      float ac=dots(p,.26,3.9,C,.10), ab=dots(p,1.31,3.6,B,.10), yg=mix(hash(floor(p*1.25)+3.),st.r,.35), ay=smoothstep(yg-.22,yg+.22,Y*1.1-.02);
      ac=mix(ac,1.,smoothstep(.9,.99,C)); ab=mix(ab,1.,smoothstep(.9,.99,B)); ay=mix(ay,1.,smoothstep(.9,.99,Y));
      ac*=step(.02,C); ab*=step(.02,B); ay*=step(.02,Y);
      // ink that never sits quite evenly
      float pin=smoothstep(.93,.97,st2.r), pin2=smoothstep(.94,.98,st.r);
      ac*=(.80+.2*st.g)*(1.-.55*pin); ab*=(.84+.16*st2.g)*(1.-.5*pin2); ay*=.9+.1*st2.g; ay*=mix(.72,1.,smoothstep(.3,.7,Y)); float at=t*(.86+.14*st.g)*(1.-.4*pin);
      vec2 m=min(p,uRes/uPx-p); float inked=smoothstep(3.2,4.4,min(m.x,m.y)+1.6*(noise(p/9.)-.5)+(st.r-.5)); ac*=inked; ab*=inked; ay*=inked; at*=inked;   // the inks stop short of the edge of the sheet
      vec3 o3=vec3(.955,.938,.895)*(.965+.06*st.b);
      o3*=mix(vec3(1),vec3(1.,.83,.16),ay); o3*=mix(vec3(1),vec3(1.,.38,.35),ac); o3*=mix(vec3(1),vec3(.13,.24,.60),ab); o3*=mix(vec3(1),vec3(.02,.66,.62),at);
      o=vec4(o3,1); }` },
  ],
};
