// Blue Willow China: cobalt brushwork under a white glaze. Teal enamel is the one other colour, and it means medicine.
const AVG = `void main(){ vec2 t=1./uRes; vec4 s=vec4(0); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=uv+(vec2(x,y)-1.5)*t*uPx; s+=vec4(texture(uSmooth,q).rgb, min(1.,texture(uFlow,q).a*2.5)); } o=s/16.; }`;
const WIDE = (src, d) => `void main(){ vec2 t=${d}/uRes*uPx*7.; vec4 s=vec4(0); float w=0.; for(int i=-9;i<=9;i++){ float g=exp(-float(i*i)/32.); s+=g*texture(${src}, uv+t*float(i)); w+=g; } o=s/w; }`;
// The whole screen's average colour, and how far its light and dark spread
const MEAN = `void main(){ vec3 s=vec3(0); float q=0.; for(int y=0;y<14;y++) for(int x=0;x<8;x++){ vec3 c=texture(wash0, (vec2(x,y)+.5)/vec2(8,14)).rgb; s+=c; q+=luma(c)*luma(c); } s/=112.; q=q/112.-luma(s)*luma(s); o=vec4(s,sqrt(max(q,0.))*3.); }`;
// Where the paint goes. r: how dark the wash, g: medicine, b: contour, a: sickly green
const PAINT = `
float heavy(float h){ // how much cobalt each hue is worth: gold least, violet most
  float y=smoothstep(.02,.09,h)*(1.-smoothstep(.17,.23,h)), g=smoothstep(.17,.23,h)*(1.-smoothstep(.4,.5,h)), v=smoothstep(.62,.72,h)*(1.-smoothstep(.86,.95,h));
  return .62 - .44*y - .16*g + .3*v; }
void main(){
  vec2 t=uPx/uRes; vec3 c=texture(uSmooth,uv).rgb; vec4 N=texture(near,uv), M=texture(mean,vec2(.5)); float soft=1.-smoothstep(.15,.45,M.a); vec3 A=mix(N.rgb,M.rgb,.5+.4*soft), H=mix(N.rgb,M.rgb,.75);
  float L=luma(c), a=luma(A), night=1.-smoothstep(.2,.42,a), gain=mix(3.2,1.,smoothstep(.12,.6,M.a));
  vec3 h=hsv(c);
  float white=smoothstep(.62,.8,L)*(1.-smoothstep(.18,.4,h.y));
  // Colour that stands apart from its surroundings is painted; what matches them stays bare china.
  float apart=smoothstep(.06,.30,length((c-L)-(H-luma(H)))*gain);
  float hue=heavy(h.x)*smoothstep(.10,.5,h.y*sqrt(gain))*smoothstep(.15,.6,h.z);
  float dark=(1.-.6*smoothstep(.35,.7,h.y))*(smoothstep(.04,.5,(a-L)*gain)*.75 + smoothstep(.24,.08,L)*smoothstep(.16,.34,a)*.5);
  float lit=night*smoothstep(.07,.3,L-a)*.42;
  // Black hair beside a white coat stays black, even at night.
  float by=0.; for(int i=0;i<8;i++){ float r=float(i)*.785; vec3 k=texture(uSmooth,uv+vec2(cos(r),sin(r))*t*(i%2==0?10.:25.)).rgb; by+=smoothstep(.42,.66,luma(k)); }
  dark=max(dark, smoothstep(.25,.13,L)*(1.-smoothstep(.15,.22,h.y*h.z))*smoothstep(.1,.95,by)*mix(.42,.92,smoothstep(.1,.15,luma(M.rgb))));
  float w=max(max(dark, hue*(.12+.88*apart)*.85), lit)*(1.-white);
  w=max(w-.07,0.)*1.08;
  float top=mix(.486,.522,smoothstep(.55,.8,h.y)); float tl=teal(c)*smoothstep(.42,.55,h.z-.12*smoothstep(.49,.5,h.x))*(1.-smoothstep(top,top+.014,h.x)); { vec3 hn=hsv(N.rgb); tl*=1.-smoothstep(.40,.46,hn.x)*(1.-smoothstep(.58,.62,hn.x))*smoothstep(.2,.36,hn.y)*(1.-smoothstep(.58,.7,h.y)); } // a teal sea is only a sea
  float sick=smoothstep(.165,.195,h.x)*(1.-smoothstep(.36,.40,h.x))*smoothstep(.18,.32,h.y)*smoothstep(.2,.35,h.z)*(.1+.9*apart);
  // Contour: a difference of two blurs taken across the edge, judged against how busy the place is.
  vec2 f=texture(uFlow,uv).xy, n=vec2(-f.y,f.x); vec3 s1=vec3(0), s2=vec3(0); float w1=0., w2=0.;
  for(int i=-6;i<=6;i++){ float x=float(i)*.62, g1=exp(-x*x/1.1), g2=exp(-x*x/5.2); vec3 k=mix(texture(uSmooth,uv+n*x*t).rgb,texture(uFrame,uv+n*x*t).rgb,.45); s1+=g1*k; s2+=g2*k; w1+=g1; w2+=g2; }
  vec3 d=s2/w2-s1/w1; float e=max(dot(d,vec3(.4)),max(d.r,max(d.g,d.b))), eb=max(-d.r,max(-d.g,-d.b));
  e=max(e, eb*night*.9)/(.028+N.a*.55);
  o=vec4(w, tl, clamp(e*.62,0.,1.), sick);
}`;
const ALONG = `void main(){ vec4 c=texture(paint,uv); vec2 t=uPx/uRes, p=uv, q=uv; float s=c.b*1.5, w=1.5; vec4 m=c; float mw=1.; vec2 f=texture(uFlow,uv).xy, fp=f, fq=-f;
  for(int i=1;i<=6;i++){ p+=fp*t*1.1; q+=fq*t*1.1; vec2 a=texture(uFlow,p).xy, b=texture(uFlow,q).xy; fp=dot(a,fp)<0.?-a:a; fq=dot(b,fq)<0.?-b:b; float g=exp(-float(i*i)/14.); vec4 x=texture(paint,p), y=texture(paint,q); s+=g*(x.b+y.b); w+=2.*g; m+=g*(x+y); mw+=2.*g; }
  m/=mw;
  float ring=0.; for(int i=0;i<8;i++){ float r=float(i)*.785; vec2 d=vec2(cos(r),sin(r))*t; ring+=step(.4,texture(paint,uv+d*42.).g)+step(.4,texture(paint,uv+d*25.).g); }
  float pale=0.; for(int i=0;i<8;i++){ float r=float(i)*.785+.39; pale+=step(.4,texture(paint,uv+vec2(cos(r),sin(r))*20.*t).g); }
  #define T(x) step(.4,texture(paint,uv+vec2(x,0)*t).g)
  float big=max(smoothstep(0.,1.6,ring-mix(3.2,5.6,smoothstep(.6,.72,hsv(texture(uSmooth,uv).rgb).y))), T(-42.)*T(-27.)*T(27.)*T(42.)); // seas and hills are not medicine
  big=max(big, smoothstep(1.6,3.4,pale)*(1.-smoothstep(.62,.7,hsv(texture(uSmooth,uv).rgb).y)));
  o=vec4(m.r, m.g*(1.-big), s/w, m.a); }`;
// How loaded the brush is over the whole plate, so that every scene can be thinned to mostly white
const LOAD = `void main(){ vec4 s=vec4(0); for(int y=0;y<16;y++) for(int x=0;x<9;x++) s+=texture(paint,(vec2(x,y)+.5)/vec2(9,16)); o=s/144.; }`;
const FINAL = `
vec3 ramp(float t){ const vec3 w=vec3(.965,.957,.925), a=vec3(.80,.86,.93), b=vec3(.545,.68,.855), c=vec3(.27,.43,.725), d=vec3(.10,.20,.49);
  return t<.25?mix(w,a,t*4.):t<.5?mix(a,b,t*4.-1.):t<.75?mix(b,c,t*4.-2.):mix(c,d,min(1.,t*4.-3.)); }
float steps(float t){ float x=t*4.6, i=floor(x), f=x-i; return (i+smoothstep(.36,.64,f))/4.6; }
void main(){
  vec2 p=gl_FragCoord.xy/uPx, t=uPx/uRes; float n=noise(p*.09), n2=noise(p*.33+9.);
  vec2 wob=(vec2(noise(p*.11),noise(p*.11+40.))-.5)*2.6;
  vec4 c=texture(along,uv+wob*t), Q=texture(load,vec2(.5));
  float thin=clamp(.15/max(Q.r,.01),.6,1.9), less=max(0.,Q.r-.12)*.42; c.r=max(0.,c.r*mix(thin,1.,smoothstep(.55,.85,c.r))-less*(1.-smoothstep(.5,.8,c.r))); c.a*=1.-smoothstep(.14,.3,Q.a);
  vec2 br=mat2(.94,.34,-.34,.94)*p; float w=c.r*(.86+.3*noise(br*vec2(.035,.22)))+(n2-.5)*.02;
  float s=steps(clamp(w,0.,1.));
  // Wet paint gathers where a wash stops.
  float around=(texture(along,uv+vec2(2.6,0)*t).r+texture(along,uv-vec2(2.6,0)*t).r+texture(along,uv+vec2(0,2.6)*t).r+texture(along,uv-vec2(0,2.6)*t).r)*.25;
  s+=clamp((c.r-around*thin+less)*.9,0.,.13)*smoothstep(.08,.2,c.r)*min(thin,1.);
  s*=.9+.2*fbm(p*.05);
  vec4 l=texture(along,uv); float th=.17+.1*(n-.5);
  float ink=smoothstep(th,th+.11,l.b), fat=smoothstep(.3,.6,l.b);
  // The fine brush: folds of a coat, a brow, a window bar.
  vec2 f=texture(uFlow,uv).xy, nn=vec2(-f.y,f.x)*t; float c0=luma(texture(uFrame,uv).rgb+texture(uFrame,uv+f*t*.8).rgb+texture(uFrame,uv-f*t*.8).rgb)/3.; 
  #define F(v) luma(texture(uFrame,uv+(v)).rgb)
  float side=max(min(F(nn*2.),F(-nn*2.)),min(F(nn*3.2),F(-nn*3.2))); side=max(side,max(max(min(F(vec2(4.2,0)*t),F(vec2(-4.2,0)*t)),min(F(vec2(0,4.2)*t),F(vec2(0,-4.2)*t))),max(min(F(vec2(3.)*t),F(vec2(-3.)*t)),min(F(vec2(3.,-3.)*t),F(vec2(-3.,3.)*t)))));
  float busy=texture(near,uv).a; float fine=smoothstep(.08,.2,(side-c0)/(.35+busy*2.3)-.02)*smoothstep(.4,.65,side)*(1.-ink);
  // Sickly skin is stippled.
  mat2 R=mat2(.8,.6,-.6,.8); vec2 g=R*p/3.3; vec2 gc=fract(g)-.5; float dot_=1.-smoothstep(.2,.34,length(gc)); 
  s=max(s, smoothstep(.35,.6,c.a)*.36); s+=dot_*smoothstep(.35,.6,c.a)*.34;
  vec3 col=ramp(clamp(s,0.,1.));
  float te=smoothstep(.22,.5,c.g); vec3 tv=mix(vec3(.36,.75,.70),vec3(.05,.50,.48),smoothstep(.3,1.15,s)); col=mix(col,tv,te);
  col=mix(col,mix(vec3(.17,.29,.62),vec3(.07,.13,.37),fat),ink*(.75+.25*fat)); col=mix(col,vec3(.19,.32,.66),fine*.85);
  // The china itself: crackle, a little unevenness, light resting on the glaze.
  vec4 k=texture(crackle,p/512.); col*=1.-(.02+.07*smoothstep(.4,.7,noise(p*.012)))*k.r*(1.-ink)-.02*(k.g-.5);
  vec2 q=uv-vec2(.2,.86); q.y*=uRes.y/uRes.x; q=mat2(.8,.6,-.6,.8)*q; float sheen=exp(-dot(q*vec2(1.1,3.),q*vec2(1.1,3.))*3.);
  col=mix(col,vec3(1),sheen*.13);
  vec2 v=uv-.5; col*=1.-.10*smoothstep(.3,.72,length(v));
  // A painted rim, as on any plate.
  vec2 S=uRes/uPx; float ed=min(min(p.x,S.x-p.x),min(p.y,S.y-p.y))+(n2-.5)*.7; float rim=max(1.-smoothstep(2.6,3.4,ed), smoothstep(4.8,5.4,ed)*(1.-smoothstep(5.9,6.5,ed)));
  col=mix(col,vec3(.965,.957,.925),1.-smoothstep(5.,6.5,ed)); col=mix(col,vec3(.17,.29,.62),rim*.9);
  o=vec4(col,1);
}`;
// Fine crazing: the edges of a warped Voronoi pattern that tiles.
const crackle = () => {
  const S = 512, N = 13, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S);
  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; const P = Array.from({ length: N * N }, (_, i) => [(i % N + rnd()) / N, (Math.floor(i / N) + rnd()) / N]);
  const W = (u, v, k) => Math.sin(6.2832 * (u * 3 + k)) * .009 + Math.sin(6.2832 * (v * 5 + k * 2)) * .007 + Math.sin(6.2832 * (u * 7 - v * 6 + k)) * .003;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u0 = i / S, v0 = j / S, u = u0 + W(u0, v0, .1), v = v0 + W(v0, u0, .6); let a = 9, b = 9; const ci = Math.floor(u * N), cj = Math.floor(v * N);
    let na, nb; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const gx = ci + dx, gy = cj + dy, q = P[((gy % N + N) % N) * N + (gx % N + N) % N]; const qx = q[0] + Math.floor(gx / N), qy = q[1] + Math.floor(gy / N), d = Math.hypot(qx - u, qy - v); if (d < a) { b = a; nb = na; a = d; na = [qx, qy]; } else if (d < b) { b = d; nb = [qx, qy]; } }
    const sep = Math.hypot(na[0] - nb[0], na[1] - nb[1]), edge = (b * b - a * a) / (2 * sep) * S, m = (j * S + i) * 4;
    im.data[m] = 255 * Math.max(0, 1 - edge / .8); im.data[m + 1] = 128 + 60 * Math.sin(6.2832 * (u0 * 2 + Math.sin(6.2832 * v0) * .2)); im.data[m + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
};
// @ stands for html[data-restyle="china"]
const CSS = `
@ { --ink: #16306e; --plum: #e9eef5; --gold: #c4d7ee; --teal: #17877c; --paper: #fbf9f2; --pink: #2c56ad; --rust: #2b55a8; --edge: #2c56ad; --lilac: #2b4a8c; --lime: #16306e; --deep: #fbf9f2; --cloth: #fbf9f2; --satin: #e9eef5; --thread: #16306e; --clay: none; --lift: none; --sheen: linear-gradient(#0000, #0000);
  --shout: "Londrina Solid", Barlow, Georgia, serif; --sign: "Londrina Solid", Barlow, Georgia, serif; --pixel: "Londrina Solid", Barlow, Georgia, serif; --logo: Shrikhand, Georgia, serif; --brush: Shrikhand, Georgia, serif;
  --glaze: linear-gradient(168deg, #ffffff 0 22%, #ffffff00 48%), radial-gradient(circle at 0 0, #2c56ad 4px, #0000 4.6px), radial-gradient(circle at 100% 0, #2c56ad 4px, #0000 4.6px), radial-gradient(circle at 0 100%, #2c56ad 4px, #0000 4.6px), radial-gradient(circle at 100% 100%, #2c56ad 4px, #0000 4.6px);
  --deepglaze: linear-gradient(168deg, #ffffff4d 0 16%, #ffffff00 44%), radial-gradient(circle at 0 0, #fbf9f2 4px, #0000 4.6px), radial-gradient(circle at 100% 0, #fbf9f2 4px, #0000 4.6px), radial-gradient(circle at 0 100%, #fbf9f2 4px, #0000 4.6px), radial-gradient(circle at 100% 100%, #fbf9f2 4px, #0000 4.6px);
  --blue: grayscale(1) contrast(1.1) brightness(1.25) sepia(1) hue-rotate(186deg) saturate(2.7); color-scheme: light; }
@ body { background: #f5f3eb; color: #16306e; }

/* A white tile: cobalt rim, a second fine line, a dot in every corner */
@ :is(.chip, .button.quiet, .go.quiet, .round, #pause, .job, .rack, .look, .choices button, .bubble, .how, .pin, .ware, .card2, .gear, .back, .lump, .seed, .night, .pane, .level, .reel, .route, .round-card, .sheet, .coin, .person, .seat, .choice, .mate, .pick button, .meet, .newlook, .reveal, .him:has(> canvas), .keys div, .count, .board, #speed, #do, #tip:not(:empty), #hint, #talk, #next, .side, #tell, #info, .row:has(> .face), .paper, #cutin blockquote, .habit, .sum li, #wet, .loot) {
  background: var(--glaze), #fbf9f2 !important; color: #16306e !important; border: 2px solid #2c56ad !important; outline: 0 !important; border-radius: 7px; clip-path: none !important; text-shadow: none !important; -webkit-text-stroke: 0 !important;
  box-shadow: inset 0 0 0 2.5px #fbf9f2, inset 0 0 0 3.5px #8fb0dc, 0 2px 5px #16306e33 !important; }
@ :is(.chip, .button.quiet, .go.quiet, .ware, .meet, .seed, .job) :is(b, em, small, span):not(.pic) { text-shadow: none !important; }
/* The tile that matters: solid cobalt */
@ :is(.go, .button, #act, #slam, #pestle, .chip.gold, .choices button:first-child, .move, .extra, #next:not(:disabled):is(button), #do.ready, .choices button.main):not(.quiet) {
  background: var(--deepglaze), #2450a4 !important; color: #fff !important; border: 2px solid #16306e !important; border-radius: 7px; outline: 0 !important; text-shadow: none !important; -webkit-text-stroke: 0 !important;
  box-shadow: inset 0 0 0 2.5px #2450a4, inset 0 0 0 3.5px #c9dcf1, 0 3px 6px #16306e40 !important; }
@ :is(#slam, #pestle, #act, .move, .extra, .go) :is(span, b, small, em):not(.icon, .tok) { color: #fff; text-shadow: none !important; -webkit-text-stroke: 0 !important; }
@ .night { border-radius: 7px; } @ #do { border-radius: 50% !important; --glaze: linear-gradient(168deg, #ffffff 0 22%, #ffffff00 48%); }
@ .name { background: #fbf9f2e0; color: #16306e; text-shadow: none !important; } @ .person .name { left: 4px; right: 4px; bottom: 4px; padding: 1px 0; }
@[data-game="stealth"] .night, @[data-game="platform"] :is(#jump, #slam) { border-radius: 9px; }
@ #slam { border-radius: 50% !important; --deepglaze: linear-gradient(168deg, #ffffff4d 0 16%, #ffffff00 44%); clip-path: none !important; }
@[data-game="runner"] #slam, @[data-game="league"] #slam { border-radius: 9px !important; }
@ :is(#slam, #pestle) > i { background: #17877c !important; opacity: .95; }
@ :is(#slam, #pestle):disabled { background: #6d86b4 !important; border-color: #41609f !important; box-shadow: inset 0 0 0 2.5px #6d86b4, inset 0 0 0 3.5px #dfe8f3 !important; }
@ :is(#slam, #pestle, #next, .extra.sig):not(:disabled) { animation: none !important; }
/* Medicine is the only thing in teal */
@ :is(#act.cure, #do.sure, .extra.bag:not(:disabled), #next:is(button):not(:disabled)):not(.quiet):not(.quiet) { background: var(--deepglaze), #17786f !important; border-color: #0d4e49 !important; box-shadow: inset 0 0 0 2.5px #17786f, inset 0 0 0 3.5px #c4e6df, 0 3px 6px #0d4e4940 !important; color: #fff !important; }
/* Chosen, finished, spotless, not yet */
@ :is(.gear, .card2, .seed, .coin, .mate, .look, .rack, .habit, #speed, .chip, .person, .seat, .pin, #sione):is(.on, .picked, .open, .drop, [aria-pressed="true"]) { background: #c4d7ee !important; box-shadow: inset 0 0 0 2.5px #fbf9f2, 0 0 0 3px #2450a4 !important; }
@ :is(.night, .pane, .reel, .way button, .level).done:not(#_):not(#_) { background: #c4d7ee !important; }
@ :is(.night, .pane, .reel, .route, .way button).clean:not(#_):not(#_), @ .route.perfect:not(#_):not(#_) { box-shadow: inset 0 0 0 2.5px #fbf9f2, 0 0 0 3.5px #17877c !important; }
@ :is(.go, .button, .ware, .night, .pane, .level, .reel, .route, .round-card, .sheet, .rack, .choice, .extra, .way button, .gear, .card2):disabled:not(#_):not(#_) { background: #e6e8ea !important; color: #4f5f82 !important; border-color: #94a5c4 !important; box-shadow: inset 0 0 0 2.5px #f3f2ec !important; opacity: 1; filter: none; }
@ :disabled:not(#slam, #pestle):not(#_) :is(b, em, small, span) { color: #4f5f82 !important; }

/* Scores: brushed straight onto the glaze */
@ :is(.money, .shift, .cash, .door b, #tokens, #night b, #night small, #score, .stars, #sub, .money small) { color: #16306e !important; text-shadow: 0 0 3px #fbf9f2, 0 0 3px #fbf9f2, 0 0 7px #fbf9f2, 0 0 12px #fbf9f2 !important; -webkit-text-stroke: 0; filter: none !important; }
@[data-game="glide"] :is(.money, .board) { transform: none; box-shadow: none; } @ .money { background: none !important; }
@ .shift small { color: #16306e !important; text-shadow: 0 0 4px #fbf9f2, 0 0 4px #fbf9f2 !important; }
@ :is(#hud, #night)::before { background: linear-gradient(#fbf9f2f2, #fbf9f200) !important; }
@ .bar { background: #fbf9f2 !important; border: 2px solid #2c56ad !important; border-radius: 6px; box-shadow: none; } @ .bar i { background: #2c56ad !important; box-shadow: none !important; } @ .bar.gold i { background: #17877c !important; }
@ .board.late:not(#_):not(#_) { background: #2450a4 !important; color: #fff !important; }
@ .money small i { border-color: #2c56ad; filter: none; } @[data-game="stealth"] .money small i { background: #2c56ad; } @[data-game="stealth"] .money small i.brace { background: #17877c; } @ .money small i.gone { opacity: .25; }
@ :is(#banner, #shout, #area) { font-family: var(--brush) !important; color: #16306e !important; -webkit-text-stroke: 0 !important; background: none !important; box-shadow: none !important; text-shadow: 0 0 2px #fbf9f2, 2px 0 0 #fbf9f2, -2px 0 0 #fbf9f2, 0 2px 0 #fbf9f2, 0 -2px 0 #fbf9f2, 2px 2px 0 #fbf9f2, -2px -2px 0 #fbf9f2, 2px -2px 0 #fbf9f2, -2px 2px 0 #fbf9f2, 0 0 14px #fbf9f2, 0 0 22px #fbf9f2 !important; }
@ .bubble.money:not(#_):not(#_) { font-family: var(--shout); color: #16306e !important; border: 0 !important; box-shadow: none !important; }
@ .bubble.zombie:not(#_):not(#_) { background: radial-gradient(#9db9e0 1.1px, #0000 1.4px) 0 0 / 6px 6px, #e4ecf6 !important; }

/* Panels are a clean plate with a painted rim */
@ :is(#panel.dim, #panel:not(.title):not(.clear):has(> .card)) { background: linear-gradient(#f8f6eef5, #f8f6eef5) !important; }
@ #panel:not(.title, .clear) :is(h1, h2, h3, p, dt, dd, .no, .quote, .label, .to, .needs li) { color: #16306e; }
@ :is(h1, h2) { font-family: var(--brush) !important; font-weight: 400 !important; text-shadow: none !important; -webkit-text-stroke: 0 !important; filter: none !important; letter-spacing: 0; }
@ .card dd, @ .cash { color: #16306e !important; }
@[data-game="index"] .card, @[data-game="glide"] #panel.dim .card { background: #fbf9f2 !important; border: 3px solid #2450a4; border-radius: 10px; box-shadow: inset 0 0 0 4px #fbf9f2, inset 0 0 0 5.5px #8fb0dc !important; }
@ :is(.card, #counter, #talk) :is(em, .cost, .pips, .job em) { color: #2b55a8; } @ #talk b { color: #2b55a8 !important; }
@ :is(#tray, #controls, #show, #counter) { background: linear-gradient(#fbf9f2, #f1efe6) !important; color: #16306e !important; border: 0 !important; border-top: 3px solid #2450a4 !important; border-radius: 0; box-shadow: inset 0 3px 0 #fbf9f2, inset 0 4.5px 0 #8fb0dc !important; }
@[data-game="match"] #tray { background: none !important; border: 0 !important; box-shadow: none !important; } @[data-game="fling"] #tray { border: 2px solid #2450a4 !important; border-radius: 9px; }
@ #tray b { color: #16306e !important; text-shadow: none; } @ #tray #next:is(button):not(:disabled) :is(b, small, span) { color: #fff !important; } @ .board small { color: #2b4a8c !important; } @ #print { display: none; } @ #tally small { color: #2b4a8c; } @ #do:not(.sure):not(.ready) small, @ #speed { font-family: Barlow, sans-serif !important; font-weight: 700; }
@ .seed b { background: #dbe6f3 !important; color: #16306e !important; font-family: var(--shout) !important; font-size: 15px !important; } @ .seed i, @ #sione i { background: #16306e99 !important; }
@ #yard button { background: #fbf9f2 !important; border: 2px solid #2c56ad !important; } @ #yard button i { background: #9dbbe2 !important; }
@ :is(#hinges, #stilts) i { background: #2c56ad !important; border-color: #16306e !important; box-shadow: none !important; } @ :is(#hinges, #stilts) i.gone { background: #dbe6f3 !important; } @ :is(#hinges, #stilts) i.brace { background: #17877c !important; }
@ :is(#licence, .badges, .marks, .pips, .earned li, #scripts) i { background: #dbe6f3 !important; border-color: #2c56ad !important; box-shadow: none !important; } @ #licence i:not(.gone), @ :is(.badges, .marks, .pips, #scripts) i.on, @ .earned li.on i { background: #17877c !important; }
@ .blisters { background: #dbe6f3; box-shadow: none; } @ .blisters i.gone { background: #a9bbd8; } @ .grit i { background: #c4d7ee; } @ .grit i.on { background: #2450a4; }
@ .side header em { color: #16306e; } @ .caution { background: #fbf9f2; color: #16306e; border-color: #2c56ad; }
@ :is(#pad, .coins) button { font-family: var(--shout); } @ #pad button { background: #fbf9f2e8 !important; color: #16306e !important; border: 2px solid #2c56ad !important; } @ #pad button.on { background: #2450a4 !important; color: #fff !important; } @ #run button { border-radius: 9px; }
@ #list li { background: #fbf9f2; color: #16306e; border-color: #17877c; } @ #list li:is(.done, .go) { background: #17786f; color: #fff; animation: none; } @ #list li.owed { background: #c4d7ee; border-color: #8fb0dc; }
@ #counter .down { background: #dbe6f3; color: #16306e; } @ #counter .down span { color: #16306e; } @ #counter .choices button { border-color: #2c56ad; }
@ .tok { background: #c4d7ee; color: #16306e; } @ #tokens i { background: radial-gradient(circle, #fbf9f2 30%, #2c56ad 34%); box-shadow: none; }
@ .move.brash, @ .move { background: var(--deepglaze), #2450a4 !important; } @ .move:nth-child(2):not(#_):not(#_) { background: var(--deepglaze), #3b69b8 !important; } @ .move:nth-child(3):not(#_):not(#_) { background: var(--deepglaze), #16306e !important; } @ .move em { background: #fbf9f2 !important; color: #16306e !important; }
@ #tell small { color: #2b55a8; } @ #ring b { border-color: #2450a4; }
@ .way { background-color: #c4d7ee !important; background-blend-mode: luminosity; } @ .route b { background: #2450a4 !important; color: #fff !important; }
@ .howto { --line: #16306e; --sheet: #fbf9f2; --blue: #2450a4; --mint: #dcebea; --warn: #c4d7ee; } @ .howto .lose { background: #e4ecf6; }
/* Every small picture is printed in the same cobalt */
@ :is(.pic, .icon, .mug, .face, .pane img, .seed img, #yard img, .meet img, .meet canvas, .reveal img, #pestle img, .coin canvas, #talk > canvas, .room, .rack canvas, #map, .him canvas, .him:not(:has(canvas)), .big:not(.choice .big), .shot img, .ware svg) { filter: var(--blue); }
@ .seed.poor img { opacity: .4; } @ .move .icon, @ .extra .icon { filter: grayscale(1) contrast(1.2) brightness(1.5) sepia(1) hue-rotate(186deg) saturate(1.4); }
/* Front covers: the poster becomes a cobalt transfer print */
@ :is(.title, .bench) { position: relative; isolation: isolate; }
@ .title::after { content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none; background: linear-gradient(#16306e00 44%, #16306ee6 74%), #2450a422; -webkit-backdrop-filter: grayscale(1) contrast(.95) brightness(1.25) sepia(1) hue-rotate(186deg) saturate(3); backdrop-filter: grayscale(1) contrast(.95) brightness(1.25) sepia(1) hue-rotate(186deg) saturate(3); }
@ .title > :not(.him) { position: relative; z-index: 1; } @ .title .him { filter: var(--blue); }
@ .title :is(h1, h2, p) { color: #fbf9f2 !important; text-shadow: 0 0 2px #16306e, 2px 0 0 #16306e, -2px 0 0 #16306e, 0 2px 0 #16306e, 0 -2px 0 #16306e, 0 0 14px #16306e, 0 0 22px #16306e !important; } @ .title p { text-shadow: 0 0 4px #16306e, 0 0 4px #16306e, 0 0 9px #16306e !important; }
@:is([data-game="siege"], [data-game="match"]) .title h1 { font-size: clamp(30px, 10.6vw, 62px) !important; }
@ .title .caution { color: #16306e !important; } @ .title .card { background: none !important; border: 0 !important; box-shadow: none !important; }
@ .title p:not(.caution) { background: none !important; border: 0 !important; box-shadow: none !important; }
/* Pecking Order is built from pictures, not a canvas, so it is printed too */
@[data-game="battle"] #restyled { display: none; }
@[data-game="battle"] :is(#game, #cutin .band) { background: #f5f3eb !important; } @[data-game="battle"] #cutin { background: #fbf9f299; } @[data-game="battle"] #cutin .band { background: #9dbbe2 !important; border-color: #2450a4; outline-color: #fbf9f2; } @[data-game="battle"] #cutin cite { color: #2b55a8; }
@[data-game="battle"] #stage > :is(.owner, .pet, #queue, #threads) { filter: grayscale(1) contrast(1.15) brightness(1.15) !important; } @[data-game="battle"] #stage::after { content: ""; position: absolute; inset: 0; z-index: 9; background: #1d3d86; mix-blend-mode: screen; pointer-events: none; } @[data-game="battle"] #cutin .who { filter: var(--blue); }
@[data-game="battle"] #place { filter: grayscale(1) contrast(.62) brightness(1.5); }
`;
export default {
  id: 'china', name: 'Blue Willow China', blurb: 'The whole game painted in cobalt on an old porcelain plate.', calm: true, base: 'paper',
  textures: { crackle },
  passes: [
    { name: 'wash0', scale: .125, frag: AVG }, { name: 'wash1', scale: .125, frag: WIDE('wash0', 'vec2(1,0)') }, { name: 'near', scale: .125, frag: WIDE('wash1', 'vec2(0,1)') },
    { name: 'mean', scale: .02, frag: MEAN }, { name: 'paint', scale: .5, frag: PAINT }, { name: 'along', scale: .5, frag: ALONG }, { name: 'load', scale: .02, frag: LOAD }, { name: 'final', frag: FINAL },
  ],
  css: CSS.replaceAll('@', 'html[data-restyle="china"]'),
};
