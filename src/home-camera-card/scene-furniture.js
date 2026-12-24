// ---------------------------------------------------------------------------
// The furniture of the rooms, kept quiet behind the camera
// ---------------------------------------------------------------------------
import { fadedIn, muted, nextId } from "./scene-kit.js";

// The furniture of each place, 230 × 80 (x 200 to 430): `{day|night}` where the two differ. Drawn in full colour here,
// muted towards the wall by decorSvg().
export const DECOR_PARTS = {
  bedroom: `<rect x="222" y="38" width="8" height="42" fill="{#a87447|#5b4130}" rx="2"/>
    <rect x="226" y="60" width="92" height="14" fill="{#8fa8e8|#4a5a94}" rx="3"/>
    <rect x="228" y="54" width="28" height="10" fill="#fff" rx="4"/>
    <path d="M254 56h60q5 0 5 6v8h-65Z" fill="{#5f7fd8|#38488a}"/>
    <path d="M254 63q30 5 65 0" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
    <rect x="226" y="73" width="92" height="3" fill="{#a87447|#5b4130}" rx="1"/>
    <path d="M230 76v4M315 76v4" stroke="{#8a5a34|#3d2b1f}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="236" y="12" width="34" height="22" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <circle cx="253" cy="23" r="6" fill="#c9b8ff"/>`,
  kids: `<path d="M218 6Q262 18 330 6" stroke="{#c9a27a|#7a6a58}" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M226 10h9l-4.5 8Z" fill="#ff7a90"/>
    <path d="M241 12h9l-4.5 8Z" fill="#ffc531"/>
    <path d="M256 13h9l-4.5 8Z" fill="#3fb8e8"/>
    <path d="M271 13h9l-4.5 8Z" fill="#6bb04f"/>
    <path d="M286 12h9l-4.5 8Z" fill="#ff7a90"/>
    <path d="M301 11h9l-4.5 8Z" fill="#ffc531"/>
    <path d="M316 9h9l-4.5 8Z" fill="#3fb8e8"/>
    <rect x="224" y="30" width="4" height="50" fill="{#e8705a|#8f4538}" rx="1"/>
    <rect x="286" y="30" width="4" height="50" fill="{#e8705a|#8f4538}" rx="1"/>
    <rect x="226" y="42" width="62" height="6" fill="{#e8705a|#8f4538}" rx="1"/>
    <rect x="228" y="37" width="58" height="6" fill="#ffd98a" rx="2"/>
    <rect x="230" y="34" width="14" height="6" fill="#fff" rx="2.5"/>
    <rect x="226" y="68" width="62" height="6" fill="{#e8705a|#8f4538}" rx="1"/>
    <rect x="228" y="63" width="58" height="6" fill="#9fdcf5" rx="2"/>
    <rect x="230" y="60" width="14" height="6" fill="#fff" rx="2.5"/>
    <path d="M280 32V80M272 32V80M272 42h8M272 52h8M272 62h8M272 72h8" stroke="{#b9503d|#6b3027}" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="298" y="68" width="12" height="12" fill="#3fb8e8" rx="1.5"/>
    <text x="304" y="77.5" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">A</text><rect x="310" y="68" width="12" height="12" fill="#ffc531" rx="1.5"/>
    <text x="316" y="77.5" text-anchor="middle" font-size="9" font-weight="700" fill="#fff">B</text><circle cx="304" cy="62" r="6" fill="#ff7a5c"/>`,
  living: `<g transform="translate(226 81) scale(0.94)"><ellipse cx="35" cy="0" rx="38" ry="2" fill="#000" opacity=".16"/>
    <path d="M8 -4v4M62 -4v4" stroke="{#7a5438|#3c2b20}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M8 -28Q8 -33 13 -33H57Q62 -33 62 -28V-10H8Z" fill="{#6da0cb|#4d7094}"/>
    <path d="M35 -32V-15" stroke="{#3f709c|#2a4058}" stroke-width="1"/>
    <rect x="8" y="-17" width="54" height="10" rx="2.5" fill="{#7fb0d8|#5a7fa8}"/>
    <path d="M35 -17v10M10 -7.5H60" stroke="{#3f709c|#2a4058}" stroke-width="1"/>
    <path d="M0 -18Q0 -23 5 -23Q10 -23 10 -18V-4H2Q0 -4 0 -6ZM60 -18Q60 -23 65 -23Q70 -23 70 -18V-6Q70 -4 68 -4H60Z" fill="{#6da0cb|#4d7094}" stroke="{#3f709c|#2a4058}" stroke-width=".7"/>
    <rect x="13" y="-28" width="13" height="12" rx="2.5" fill="#ffd166" transform="rotate(-8 19 -22)" opacity="{1|0.75}"/>
    </g><rect x="234" y="12" width="26" height="20" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <path d="M236 30l8 -9l5 5l4 -4l6 8Z" fill="#8fcb9f"/>
    <g transform="translate(306 80)"><path d="M0 -10Q-9 -16 -10 -27Q-1 -22 0 -10M0 -10Q9 -15 11 -25Q2 -21 0 -10M0 -10Q-3 -22 1 -33Q5 -22 0 -10M0 -10Q-10 -10 -14 -17Q-5 -18 0 -10M0 -10Q9 -9 14 -15Q6 -17 0 -10" fill="{#4aa564|#2f7a4e}"/>
    <path d="M0 -10Q-5 -18 -9 -25M0 -10Q5 -17 10 -24M0 -10Q0 -22 1 -31" stroke="{#2f8048|#235e3b}" stroke-width=".8" fill="none"/>
    <path d="M-7 -11H7L5 0H-5Z" fill="{#d0744a|#8a4a2c}"/>
    <rect x="-8" y="-13" width="16" height="3.2" rx="1" fill="{#e08a5e|#9b5635}"/>
    </g><rect x="264" y="18" width="18" height="14" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <circle cx="273" cy="25" r="4" fill="#ff8a5c"/>`,
  loggia: `{|<g fill="#fff" opacity=".8"><circle cx="262" cy="30" r=".7"/>
    <circle cx="292" cy="36" r=".8"/>
    <circle cx="238" cy="33" r=".6"/>
    <circle cx="306" cy="31" r=".7"/>
    </g>}<g transform="translate(270 35) scale(.55)" fill="{#fff|#485c7e}"><circle cx="-14" cy="0" r="7"/>
    <circle cx="-4" cy="-6" r="9.5"/>
    <circle cx="9" cy="-3" r="8"/>
    <rect x="-21" y="-1" width="39" height="8" rx="4"/>
    </g><path d="M200 74Q222 60 262 64T330 60V80H200Z" fill="{#b9dba9|#24485a}"/>
    <path d="M200 78Q240 69 280 71T330 68V80H200Z" fill="{#98cc7c|#23503f}"/>
    <path d="M220 52H316M220 76H316" stroke="{#425974|#7b8fa8}" stroke-width="2.6"/>
    <path d="M230 52V76M241 52V76M252 52V76M263 52V76M274 52V76M285 52V76M296 52V76M307 52V76" stroke="{#425974|#7b8fa8}" stroke-width="1.3"/>
    <path d="M220 8L227 17V80H220Z" fill="{#d3d1cd|#363d4b}"/>
    <rect x="220" y="7" width="98" height="10" fill="{#a67e55|#654c37}"/>
    <path d="M220 12H318" stroke="{#7d5a39|#443224}" stroke-width=".8"/>
    <rect x="315" y="0" width="160" height="80" fill="{#f3f0ea|#434b5b}"/>
    <path d="M315 8V80" stroke="{#d3d1cd|#363d4b}" stroke-width="1.6"/>
    <rect x="208" y="0" width="270" height="8" fill="{#fbfaf7|#525b6c}"/>
    <path d="M208 8H480" stroke="{#d3d1cd|#363d4b}"/>
    <rect x="209" y="6" width="12" height="74" fill="{#fbfaf7|#525b6c}"/>
    <rect x="207" y="75" width="16" height="5" rx=".8" fill="{#c9c9cb|#6d7689}"/>
    <path d="M223 15Q252 36 270 19Q296 32 314 16" stroke="{#644937|#8a6a50}" fill="none"/>
    <circle cx="227" cy="18" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="227" cy="18" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="227" cy="18" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <circle cx="240" cy="24" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="240" cy="24" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="240" cy="24" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <circle cx="254" cy="26" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="254" cy="26" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="254" cy="26" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <circle cx="268" cy="22" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="268" cy="22" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="268" cy="22" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <circle cx="282" cy="23" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="282" cy="23" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="282" cy="23" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <circle cx="296" cy="25" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="296" cy="25" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="296" cy="25" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <circle cx="309" cy="20" r="{|7" fill="#ffd257" opacity=".2"/>
    <circle cx="309" cy="20" r="4.2" fill="#ffd257" opacity=".3"/>
    <circle cx="309" cy="20" r="}2.2" fill="{#ffe9a8|#fff6d0}" stroke="{#c99a4a|none}" stroke-width=".5"/>
    <rect x="240" y="77" width="84" height="3" rx="1.5" fill="{#e0762f|#a5562a}"/>
    <path d="M243 78.5H321" stroke="#ffddb7" stroke-width=".8" stroke-dasharray="3 3"/>
    <g transform="translate(232 80) scale(.95)"><path d="M0 -10Q-9 -16 -10 -27Q-1 -22 0 -10M0 -10Q9 -15 11 -25Q2 -21 0 -10M0 -10Q-3 -22 1 -33Q5 -22 0 -10M0 -10Q-10 -10 -14 -17Q-5 -18 0 -10M0 -10Q9 -9 14 -15Q6 -17 0 -10" fill="{#4aa564|#2f7a4e}"/>
    <path d="M-7 -11H7L5 0H-5Z" fill="{#e0762f|#a5562a}"/>
    <rect x="-8" y="-13" width="16" height="3.2" rx="1" fill="{#ef8f4c|#b9683a}"/>
    </g><g transform="translate(244 0)"><path d="M8 72L5 79M42 72L45 79" stroke="{#a87a4c|#6b5039}" stroke-width="3.4" stroke-linecap="round"/>
    <rect y="43" width="48" height="31" rx="9" fill="{#9d49bf|#69408a}"/>
    <rect x="6" y="60" width="41" height="11" rx="5" fill="{#b562d6|#7e4fa0}" stroke="{#d9a0ee|#b98ad0}"/>
    <rect y="54" width="10" height="20" rx="4" fill="{#9d49bf|#69408a}" stroke="{#8a3aad|#55327a}" stroke-width=".6"/>
    <g transform="rotate(-10 23 54)"><rect x="15" y="47" width="17" height="14" rx="3.5" fill="{#12a594|#0f8577}"/>
    <path d="M19 54l4.5 -4l4.5 4l-4.5 4Z" fill="none" stroke="#fff" opacity=".7"/>
    </g></g><path d="M309 65V77M302 77.5H316" stroke="{#425974|#7b8fa8}" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="296" y="62" width="26" height="4" rx="1.8" fill="{#a87a4c|#6b5039}"/>
    <rect x="304" y="56" width="7" height="6" rx="1" fill="#fff"/>
    <path d="M311 57.5q3 0 0 3" fill="none" stroke="#fff" stroke-width="1.1"/>`,
  none: `<rect x="236" y="16" width="34" height="26" fill="{#fff|#8b95a6}" rx="1" stroke="#c99a68" stroke-width="1.6"/>
    <path d="M238 40l9 -12l7 7l5 -5l9 10Z" fill="#8fcb9f"/>
    <circle cx="261" cy="24" r="3" fill="#ffc933"/>
    <rect x="240" y="58" width="60" height="4" fill="{#c99a68|#7a5a40}" rx="1"/>
    <path d="M246 62v18M294 62v18" stroke="{#a57a4e|#5b4130}" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M264 58q-5 -8 0 -12h6q5 4 0 12Z" fill="#e8705a"/>
    <g transform="translate(314 80)"><path d="M0 -10Q-9 -16 -10 -27Q-1 -22 0 -10M0 -10Q9 -15 11 -25Q2 -21 0 -10M0 -10Q-3 -22 1 -33Q5 -22 0 -10M0 -10Q-10 -10 -14 -17Q-5 -18 0 -10M0 -10Q9 -9 14 -15Q6 -17 0 -10" fill="{#4aa564|#2f7a4e}"/>
    <path d="M0 -10Q-5 -18 -9 -25M0 -10Q5 -17 10 -24M0 -10Q0 -22 1 -31" stroke="{#2f8048|#235e3b}" stroke-width=".8" fill="none"/>
    <path d="M-7 -11H7L5 0H-5Z" fill="{#d0744a|#8a4a2c}"/>
    <rect x="-8" y="-13" width="16" height="3.2" rx="1" fill="{#e08a5e|#9b5635}"/>
    </g>`,
  office: `<rect x="224" y="56" width="100" height="4" fill="{#c99a68|#7a5a40}" rx="1"/>
    <path d="M230 60v20M318 60v20" stroke="{#a57a4e|#5b4130}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="292" y="60" width="24" height="18" fill="{#f3f5f7|#59667a}" rx="1"/>
    <path d="M300 66h8M300 72h8" stroke="#8b98a8" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="246" y="28" width="46" height="25" fill="#1c2330" rx="2"/>
    <rect x="248" y="30" width="42" height="20.5" fill="#4365b4" rx="1"/>
    <path d="M252 36h14M252 40h24M252 44h10" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>
    <rect x="265" y="53" width="8" height="3" fill="#59636f"/>
    <rect x="224" y="12" width="42" height="3" fill="{#a87447|#6b4d35}" rx="1"/>
    <rect x="228" y="2" width="5" height="10" fill="#e2574c" rx="0.6"/>
    <rect x="234" y="4" width="5" height="8" fill="#4f86c6" rx="0.6"/>
    <rect x="240" y="1" width="5" height="11" fill="#f2b03d" rx="0.6"/>
    <rect x="246" y="3" width="5" height="9" fill="#6bb04f" rx="0.6"/>
    <path d="M232 48h9v5q0 3 -3 3h-3q-3 0 -3 -3Z" fill="#ef7a5a"/>
    <path d="M241 49.5q3.5 0 0 4" stroke="#ef7a5a" stroke-width="1.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="236" y="64" width="20" height="3" fill="#24303d" rx="1.5"/>
    <path d="M246 67v10M238 79h16" stroke="#24303d" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
};

// The furniture of a place, muted, fading in after the text (`fade`), with a clearing behind the subject (`clear`:
// x, y and the two radii).
export const decorSvg = (k, name, dx = 0, m = undefined, clear = [344, 36, 82, 38], fade = true) => {
  const parts = DECOR_PARTS[name].replace(/\{([^{}|]*)\|([^{}|]*)\}/g, k("$1", "$2"));
  let g = `<g transform="translate(${dx} 0)">${muted(k, parts, m ?? undefined)}</g>`;
  if (fade) g = fadedIn(g);
  if (!clear) return g;
  const id = nextId();
  const [x, y, rx, ry] = clear;
  return `${g}<radialGradient id="${id}"><stop offset="0" stop-color="${k.wall}" stop-opacity=".95"/><stop offset=".62" stop-color="${k.wall}" stop-opacity=".8"/><stop offset="1" stop-color="${k.wall}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${id})"/>`;
};
