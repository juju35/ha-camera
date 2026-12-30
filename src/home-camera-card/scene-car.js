// ---------------------------------------------------------------------------
// The car of the header: the small green electric one of the house views (ha-security-panel, ha-house-card), copied from there
// ---------------------------------------------------------------------------
import { seq } from "./scene-kit.js";

const carP = (d, f, e = "") => `<path d="${d}" fill="${f}" ${e}/>`;
const carC = (x, y, r, f, e = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`;

// Its nose to the right, in the frame it was drawn in: 50 to 492 wide, its wheels on y = 288
const CAR_DEFS =
  '<defs><linearGradient id="hc-car-green" x2="0" y2="1"><stop stop-color="#6cd756"/><stop offset=".29" stop-color="#139044"/><stop offset=".43" stop-color="#21a842"/><stop offset=".51" stop-color="#56cd51"/><stop offset=".6" stop-color="#18af41"/><stop offset="1" stop-color="#04723e"/></linearGradient>' +
  '<linearGradient id="hc-car-window" x2=".3" y2="1"><stop stop-color="#112039"/><stop offset="1" stop-color="#28465b"/></linearGradient>' +
  '<linearGradient id="hc-car-metal" x2=".4" y2="1"><stop stop-color="#f6f9fa"/><stop offset=".55" stop-color="#95a7b0"/><stop offset="1" stop-color="#d5dde1"/></linearGradient>' +
  '<clipPath id="hc-car-cut"><path d="M 138 84 L 139 84 156 114 Q 217 111 269 113 C 304 114 313 126 369 158 L 374 159 376 161 Q 413 165 447 173 Q 468 177 476 190 L 485 202 488 213 487 218 Q 491 228 485 244 L 487 251 490 256 490 258 467 263 454 261 C 449 277 434 288 415 288 Q 392 288 382 273 L 369 269 366 265 338 265 333 266 185 265 162 265 159 270 146 274 Q 134 288 115 288 C 95 288 81 276 76 255 L 69 254 Q 56 246 54 239 L 52.5 213 62 206 63 187 61 186 63 181 72 170 82 156 94 147 99 147 114 132 127 123 108 125 Q 102 121 132 117 L 154 114 Z"/></clipPath></defs>';
const greenCar = () => {
  const wheel = [
    carC(0, 0, 40, "#121c2c"),
    carC(0, 0, 36, "none", 'stroke="#293447"'),
    carC(0, 0, 31, "#354153"),
    carC(0, 0, 29, "#101825", 'stroke="url(#hc-car-metal)" stroke-width="2"'),
    ...seq(16).map((i) => carP("M-1 -29H1L2 -18H-2Z", "url(#hc-car-metal)", `transform="rotate(${i * 22.5})"`)),
    carC(0, 0, 19, "url(#hc-car-metal)", 'stroke="#404e5b"'),
    carC(0, 0, 11, "#172333"),
    carC(0, 0, 8, "#a2afb7"),
    carC(0, 0, 5, "#132030"),
    carP("M0 -4L2 0 0 4 -2 0Z", "none", 'stroke="#fff"'),
  ].join("");
  const body = [
    carP("M50 80H491V290H50Z", "#0c1726"),
    carP("M50 80H491V259L360 256 193 253 54 262Z", "url(#hc-car-green)"),
    carP("M136 83L155 117H159L139 83Z", "#112334"),
    carP("M103 124Q159 113 273 117Q296 117 318 130L369 162 356 163Q307 132 292 130L151 126 116 156 90 154 126 124Z", "#112134"),
    carP("M105 121Q171 111 272 114Q300 114 319 128L371 160", "none", 'stroke="#a2e779" stroke-width="2"'),
    carP("M98 148L124 126 146 124 117 149Z", "#24434c"),
    carP("M124 159L126 153 148 128Q152 123 161 123L266 122Q289 122 306 132L355 164 331 166Z", "url(#hc-car-window)", 'stroke="#0c1828" stroke-width="2"'),
    carP("M126 157L148 130 150 158ZM212 123H240L247 162H218Z", "#172238"),
    carP("M159 157L178 134H193L177 158ZM264 160L284 132 296 135 276 161Z", "#668291", 'opacity=".43"'),
    carP("M120 159L333 166", "none", 'stroke="#91d587"'),
    carP("M79 171Q147 168 160 178L182 194Q186 186 203 188L365 195Q421 174 468 203Q452 183 422 181L327 176 115 170Z", "#a3e672", 'opacity=".5"'),
    carP("M75 171Q122 170 142 175M367 178Q445 180 456 192", "none", 'stroke="#cdf5ac" stroke-width="2"'),
    carP("M64 217Q97 175 148 202L161 221 160 253H64ZM364 219Q400 174 450 203L468 226V255H364Z", "#108643"),
    carP("M124 153Q113 175 121 195M224 121L234 166Q241 195 238 249M354 164Q375 178 357 256", "none", 'stroke="#115335" stroke-width="1.25"'),
    carP("M164 255L197 245 335 248 360 254 367 264H161Z", "#1c2a39"),
    carP("M174 255L196 249 336 252 352 256Z", "#455166"),
    carP("M61 253V240A54 54 0 0 1 169 245V267H61ZM361 264V245A54 54 0 0 1 469 245V264Z", "#1d2735"),
    carP("M66 261V248A49 49 0 0 1 164 248V270H66ZM366 264V248A49 49 0 0 1 464 248V264Z", "#0d1523"),
    carP("M167 236Q161 194 117 193M365 224Q386 178 450 198", "none", 'stroke="#75ce6d" stroke-width="1.5"'),
    carP("M61 188L61 179 93 147H104L86 165 73 187Z", "#151d2b"),
    carP("M458 181Q476 187 482 201L467 198Z", "#152234"),
    carP("M475 217H492V246L475 243Z", "#122230"),
    carP("M478 241V224H484V233", "none", 'stroke="#f3faff" stroke-width="2"'),
    carP("M464 260L472 251H490V261Z", "#364451"),
    carP("M241 182Q255 175 271 183L267 187H246Z", "#0b6335"),
    carP("M247 182H265", "none", 'stroke="#71cd6e" stroke-width="3" stroke-linecap="round"'),
    carP("M316 167L326 158Q317 145 330 147Q344 149 345 160L361 164 359 169 334 166Z", "#102130"),
    carP("M323 154Q326 143 341 155Z", "url(#hc-car-metal)"),
    carP("M63 183L69 175 76 175 71 183ZM75 169L93 150H99L81 169Z", "#ef3a32"),
    carP("M462 184L476 191 481 198 470 195Z", "#fff5cf"),
    `<g transform="translate(115 248)">${wheel}</g>`,
    `<g transform="translate(415 248)">${wheel}</g>`,
  ].join("");
  return `${CAR_DEFS}<g clip-path="url(#hc-car-cut)">${body}</g>`;
};

// The car from x `left`, its wheels on y `ground`, `w` wide.
export const carSvg = (left, ground, w) => {
  const z = w / 442;
  return `<g transform="translate(${(left - 50 * z).toFixed(2)} ${(ground - 288 * z).toFixed(2)}) scale(${z.toFixed(4)})">${greenCar()}</g>`;
};
