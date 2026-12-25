// CSS that every style needs in its own colours: the story's scenes, the last
// boss and the mirror in the staff room. A style passes its paints:
// paper, ink, line (borders), soft (quiet fill), glow (a chosen or main thing),
// onGlow (text on it), red (names and prices), teal (medicine), font, weight,
// round (corners), wall (the staff room behind things) and shade (its shadow).
export const sharedCss = (id, p) => `
html[data-restyle="${id}"] {
  & #scene { background: ${p.paper}; color: ${p.ink}; --gold: ${p.glow}; --teal: ${p.teal}; --ink: ${p.line}; --paper: ${p.paper}; }
  & #scene .backs::after { background: linear-gradient(#0000 55%, ${p.paper}cc); }
  & #scene .who i { filter: drop-shadow(0 0 2px ${p.paper}) drop-shadow(0 0 2px ${p.paper}); }
  & #scene .who.quiet { filter: none; opacity: .45; }
  & #scene .say { background: ${p.paper}; border: 2.5px solid ${p.line}; border-radius: ${p.round}; box-shadow: ${p.shade}; }
  & #scene .say p { color: ${p.ink}; }
  & #scene .say.told { background: ${p.soft}; box-shadow: ${p.shade}; }
  & #scene .say b { background: ${p.line}; color: ${p.paper}; border-radius: ${p.round}; font: ${p.weight} 21px/1.25 ${p.font}; letter-spacing: 0; }
  & #scene .say.mine b { background: ${p.teal}; color: #fff; }
  & #scene .more { background: ${p.red}; }
  & #scene :is(.answers button, .skip) { background: ${p.glow}; color: ${p.onGlow}; border: 2.5px solid ${p.line}; border-radius: ${p.round}; }
  & #scene button.skip { background: ${p.paper}; color: ${p.ink}; }
  & #scene button:focus-visible { outline-color: ${p.red}; }
  & #scene .far { background: ${p.line}33; }
  & #scene .big { background: ${p.paper}; border-color: ${p.line}; color: ${p.ink}; }
  & #scene .big strong { color: ${p.red}; font: ${p.weight} clamp(38px, 11.5vw, 108px)/1 ${p.font}; text-shadow: none; }
  & #scene .big small { color: ${p.ink}; }
  & #scene .big q { background: ${p.soft}; color: ${p.ink}; }
  & #scene .who.phone i { border-color: ${p.line}; background: radial-gradient(circle at 50% 36%, ${p.paper} 0 22px, #0000 23px), ${p.glow}; }
  & #scene .who.phone::after { color: ${p.onGlow}; font: ${p.weight} 30px/1 ${p.font}; }

  & #goal small, & .chat dt, & .part { color: ${p.red}; }
  & :is(#goal i, .case-open summary em, .pin.goal) { background: ${p.red} !important; color: #fff !important; border-color: ${p.paper} !important; }
  & #goal-mark i { background: ${p.red}; } & #goal-mark::before { background: ${p.paper}; border-color: ${p.line}; }
  & :is(.chapter, .case-open details) { background: ${p.soft}; color: ${p.ink}; border: 1.5px solid ${p.line}; border-radius: ${p.round}; }
  & .chapter.done { background: color-mix(in srgb, ${p.teal} 22%, ${p.paper}); }
  & .label:not([aria-live]) { background: ${p.paper}; border-color: ${p.line}; color: ${p.ink}; } & .label i.found { border-color: ${p.line}; background: ${p.teal}; color: #fff; }

  &[data-game="finale"] {
    & :is(.patience, .boss b) { font: ${p.weight} 22px/1 ${p.font}; color: ${p.red}; letter-spacing: 0; }
    & .patience { font-size: 27px; } & .boss b { color: ${p.ink}; font-size: 18px; white-space: nowrap; } & .patience i { color: ${p.line}77; }
    & :is(.patience, .boss) { background: ${p.paper}; border: 2px solid ${p.line}; border-radius: ${p.round}; padding: 5px 8px 4px; } & .patience { align-self: start; }
    & :is(.patience, .boss) :is(b, i, small), & .patience { text-shadow: none; } & :is(.patience, .boss) small { color: ${p.ink}; }
    & .boss .bar i { background: ${p.red} !important; } & .boss .bar.label i { background: ${p.glow} !important; } & .boss .bar.rinse i { background: ${p.teal} !important; }
    & :is(#speech, #rule, .how li) { background: ${p.paper}; color: ${p.ink}; border: 2.5px solid ${p.line}; border-radius: ${p.round}; box-shadow: none; }
    & #speech.him, & .how .good { background: ${p.teal}; color: #fff; } & .how .good b { color: #fff !important; text-shadow: none !important; }
    & ul.how { background: none !important; border: 0 !important; box-shadow: none !important; padding: 0 !important; }
    & .how b { font: ${p.weight} 19px/1.1 ${p.font}; }
    & #big { background: linear-gradient(90deg, ${p.glow} var(--held, 100%), ${p.paper} var(--held, 100%)); color: ${p.onGlow}; border-color: ${p.line}; border-radius: ${p.round}; box-shadow: ${p.shade}; font: ${p.weight} 38px/1 ${p.font}; letter-spacing: 0; }
    & #arrival { border-color: ${p.line}; background: linear-gradient(100deg, ${p.glow}, ${p.soft}); }
    & #arrival :is(b, span, em) { color: ${p.ink}; font-family: ${p.font}; font-weight: ${p.weight}; text-shadow: 0 0 3px ${p.paper}, 0 0 3px ${p.paper}, 0 0 6px ${p.paper}; } & #arrival b { color: ${p.red}; }
    & .title:not(#_ #_ #_ #_) { background: linear-gradient(#0000 28%, ${p.paper} 52%) !important; } & .title::before, & .title::after { content: none !important; }
    & .title .card { background: none !important; border: 0 !important; box-shadow: none !important; padding-top: 34vh; }
    & .last, & .turn { color: ${p.red}; }
  }

  &[data-game="collection"] {
    & .parts a { color: ${p.ink}; border-color: ${p.line}55; } & .parts [aria-current="page"] { background: ${p.glow}; color: ${p.onGlow}; border-color: ${p.line}; }
    & :is(.note, .panel legend, .speaks span) { color: ${p.ink}; }
    & :is(.tools button:not(.go), .words button, .speaks button) { background: ${p.paper}; color: ${p.ink}; border: 2px solid ${p.line}; border-radius: ${p.round}; }
    & .tools button:disabled:not(.go) { opacity: 1; color: ${p.ink}aa; border-style: dashed; }
    & .chips button { color: ${p.ink}; background: none; } & .chips [aria-selected="true"] { background: ${p.line}; color: ${p.paper}; border-radius: ${p.round}; }
    & .words small, & .heads small { color: ${p.red}; }
    & .heads button { background: ${p.soft}; color: ${p.ink}; border-color: ${p.line}; border-radius: ${p.round}; }
    & :is(.prints button, .hung button:not(.bin)) { border-color: ${p.line}; border-radius: ${p.round}; background: ${p.soft}; color: ${p.ink}; } & .prints small { background: ${p.paper}e6; color: ${p.red}; }
    & .hung b { color: ${p.red}; } & .bin { color: #fff; }
    & :is(.words, .heads, .prints, .speaks) [aria-pressed="true"] { background-color: ${p.glow}; color: ${p.onGlow}; border-color: ${p.line}; box-shadow: 0 0 0 3px ${p.glow}, 0 0 0 5px ${p.line}; }
    & .dyes [aria-pressed="true"]::before, & .dyes .on::before { box-shadow: 0 0 0 2px ${p.paper}, 0 0 0 5px ${p.line}; } & .dyes .nil::before { background: linear-gradient(135deg, transparent 46%, ${p.red} 46% 54%, transparent 54%), ${p.paper}; }
  }
}
@media (max-width: 899px) { html[data-restyle="${id}"] body[data-room="wardrobe"] .stage { background: ${p.wall}; } }
`;
