'use strict';
// Artwork is authored at 10 units/mm. The groups describe visible material
// regions, not additive process layers. Metal implies copper under an opening.
const fs = require('node:fs'),
  path = require('node:path'),
  catalog = require('../catalog.json');
const pub = path.resolve(__dirname, '../public');
const palettes = {
  深绿: ['#09443b', '#1a6253'],
  黑色: ['#191b1e', '#343739'],
  紫色: ['#46274a', '#693f69'],
  海军蓝: ['#112e50', '#235178'],
  红色: ['#8b3027', '#ae4935'],
  白色: ['#efe9d9', '#d9cdb6'],
  透明阻焊: ['#24201d', '#c57949'],
};
const n = (v) => +v.toFixed(2),
  repeat = (m, fn) => Array.from({ length: m }, (_, i) => fn(i)).join('');
const xy = (x, y) => n(x) + ' ' + n(y),
  point = (x, y, r, a) => xy(x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180));
const stroke = (w) => (w ? 'fill="none" stroke="currentColor" stroke-width="' + n(w) + '"' : '');
const p = (d, w) => '<path d="' + d + '" ' + stroke(w) + '/>';
const circle = (x, y, r, w) =>
  '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" ' + stroke(w) + '/>';
const box = (x, y, w, h, r = 0, s) =>
  '<rect x="' +
  n(x) +
  '" y="' +
  n(y) +
  '" width="' +
  n(w) +
  '" height="' +
  n(h) +
  '" rx="' +
  r +
  '" ' +
  stroke(s) +
  '/>';
const move = (x, y, art, a = 0) =>
  '<g transform="translate(' + xy(x, y) + ') rotate(' + n(a) + ')">' + art + '</g>';
const line = (x, y, X, Y, w = 3) => p('M' + xy(x, y) + 'L' + xy(X, Y), w);
const arc = (x, y, r, a, b, w = 3) =>
  p('M' + point(x, y, r, a) + 'A' + xy(r, r) + ' 0 ' + (b - a > 180 ? 1 : 0) + ' 1 ' + point(x, y, r, b), w);
const ray = (x, y, r, R, a, w = 3) => p('M' + point(x, y, r, a) + 'L' + point(x, y, R, a), w);
const star = (x, y, r) =>
  move(x, y, p('M0 ' + -r + 'Q2 -2 ' + r + ' 0Q2 2 0 ' + r + 'Q-2 2 ' + -r + ' 0Q-2 -2 0 ' + -r + 'Z'));
const cross = (x, y, r = 10) => line(x - r, y, x + r, y, 2.5) + line(x, y - r, x, y + r, 2.5);
const polar = (x, y, r, R, m, offset = 0) =>
  repeat(m, (i) => ray(x, y, r, R + (i % 5 ? 0 : 9), (360 * i) / m + offset, 3));
// Draw lettering as paths so downloads remain self-contained across editors.
const alphabet = {
  A: '08 40 88|26 66',
  B: '08 00 60 81 83 64 04|64 85 87 68 08',
  C: '81 70 20 02 06 28 78 87',
  D: '00 60 82 86 68 08 00',
  E: '80 00 08 88|04 64',
  F: '80 00 08|04 64',
  G: '81 70 20 02 06 28 68 86 84 54',
  H: '00 08|80 88|04 84',
  I: '10 70|40 48|18 78',
  J: '10 80 86 68 28 06',
  K: '00 08|80 04 88',
  L: '00 08 88',
  M: '08 00 44 80 88',
  N: '08 00 88 80',
  O: '20 60 82 86 68 28 06 02 20',
  P: '08 00 60 82 64 04',
  Q: '20 60 82 86 68 28 06 02 20|55 88',
  R: '08 00 60 82 64 04|44 88',
  S: '80 20 02 24 64 86 68 08',
  T: '00 80|40 48',
  U: '00 06 28 68 86 80',
  V: '00 48 80',
  W: '00 18 44 78 80',
  X: '00 88|08 80',
  Y: '00 44 80|44 48',
  Z: '00 80 08 88',
  0: '20 60 82 86 68 28 06 02 20|17 71',
  1: '22 40 48|18 78',
  2: '01 20 60 82 83 08 88',
  3: '00 80 44 64 86 68 08',
  4: '60 05 85|60 68',
  5: '80 00 04 64 86 68 08',
  6: '80 20 02 06 28 68 86 64 04',
  7: '00 80 28',
  8: '20 60 82 64 24 02 20|24 06 28 68 86 64',
  9: '08 68 86 82 60 20 02 24 84',
  '/': '18 70',
  '.': '47 48',
  '-': '14 74',
  '+': '14 74|41 47',
};
function type(x, y, str, h = 15, w = 2.5, space = 1.18) {
  let d = '';
  [...str].forEach((ch, j) => {
    if (ch === ' ') return;
    for (const segment of alphabet[ch].split('|'))
      d +=
        'M' +
        segment
          .split(' ')
          .map((t) => xy(x + h * (j * space + t[0] * 0.09375), y + (h * t[1]) / 8))
          .join('L');
  });
  return p(d, w);
}
function compose(c) {
  let covered = '',
    exposed = '',
    silk = '',
    cuts = '',
    outline = box(0, 0, 840, 520, 17);
  const id = String(c.number).padStart(2, '0');
  const folio = (label) => type(36, 36, label) + type(760, 36, id);
  const grid = (dx = 40, dy = 40) =>
    repeat(19, (i) => repeat(11, (j) => circle(60 + i * dx, 60 + j * dy, 2)));
  switch (c.number) {
    case 1: {
      // A split annular escapement and an eccentric satellite.
      const X = 404,
        Y = 260;
      covered =
        repeat(2, (i) => circle(X, Y, 234 + i * 12, 5)) +
        polar(X, Y, 114, 196, 96) +
        repeat(2, (i) =>
          move(
            i ? 840 : 0,
            i ? 520 : 0,
            repeat(7, (j) => line(34, 185 + 13 * j, 142, 185 + 13 * j, 4)),
            180 * i,
          ),
        );
      exposed =
        circle(X, Y, 223, 4) +
        circle(X, Y, 210, 3) +
        polar(X, Y, 184, 193, 120, 3) +
        repeat(
          3,
          (i) =>
            arc(X, Y, 165, 120 * i - 85, 120 * i + 9, 16) + arc(X, Y, 148, 120 * i - 85, 120 * i + 19, 4),
        ) +
        circle(X, Y, 123, 5) +
        circle(X, Y, 112, 3) +
        repeat(31, (i) => {
          const y = (i - 15) * 6.4,
            R = Math.sqrt(101 ** 2 - y * y);
          return line(X - R, Y + y, X + R, Y + y, 3.4);
        }) +
        circle(142, 260, 29, 6) +
        circle(142, 260, 10) +
        line(49, 260, 100, 260) +
        circle(666, 260, 30, 3) +
        circle(666, 260, 20) +
        line(710, 260, 797, 260) +
        star(210, 101, 23) +
        star(598, 419, 23);
      silk =
        folio('AURORA') +
        type(35, 466, '23.5 / N') +
        type(690, 466, 'SOL 01') +
        cross(143, 399) +
        cross(666, 121) +
        star(753, 176, 11) +
        star(89, 344, 11);
      break;
    }
    case 2: {
      // A ruled wave. Every intermediate curve interpolates two shores.
      const wave = (t) =>
        'M30 ' +
        n(143 + 295 * t) +
        'C228 ' +
        n(387 + 94 * t) +
        ' 314 ' +
        n(-4 + 305 * t) +
        ' 468 ' +
        n(152 + 205 * t) +
        'C622 ' +
        n(308 + 105 * t) +
        ' 691 ' +
        n(299 + 193 * t) +
        ' 810 ' +
        n(95 + 218 * t);
      covered = repeat(21, (i) => line(36 + i * 38, 78, 36 + i * 38, 443, 3));
      exposed =
        repeat(21, (i) => p(wave(i / 20), i % 5 === 0 ? 4.7 : 3.2)) +
        circle(582, 111, 54) +
        circle(582, 111, 66, 3) +
        repeat(6, (i) => circle(72 + i * 35, 117, 3 + i * 0.6));
      silk =
        folio('TIDAL STUDY') +
        type(35, 471, 'PACIFIC') +
        type(665, 471, '06 / 12') +
        repeat(22, (i) => line(34 + i * 16, 66, 34 + i * 16, i % 5 ? 75 : 86, 2.4)) +
        repeat(4, (i) => cross(673 + i * 38, 449 - 8 * i, 7));
      break;
    }
    case 3: {
      covered =
        repeat(11, (i) => p('M' + xy(40 + i * 30, 448 - i * 16) + 'l390 -210', 4)) +
        repeat(9, (i) => p('M' + xy(132 + i * 51, 42) + 'l260 140', 4));
      // Two vanishing directions. Each pier has one solid and one engraved face.
      for (let i = 0; i < 5; i++) {
        const x = 112 + i * 137,
          y = 302 - i * 46;
        exposed += move(
          x,
          y,
          p('M0 0L78 -39V109L0 148Z') +
            p('M0 -10L78 -49L40 -68L-38 -29Z') +
            repeat(5, (j) => line(-40 + j * 8, -19 + j * 4, -40 + j * 8, 128 + j * 4, 4)),
        );
      }
      silk =
        folio('PRISM') +
        type(677, 466, 'ISO / 5') +
        cross(202, 83) +
        p('M396 461L759 280M753 302L773 273L739 272', 3) +
        repeat(5, (i) => line(48, 228 - i * 17, 88 + i * 28, 208 - i * 31, 3));
      break;
    }
    case 4: {
      covered = repeat(11, (i) => circle(421, 260, 38 + i * 21, 4));
      exposed = repeat(42, (i) =>
        repeat(24, (j) => {
          const x = 51 + 18 * i,
            y = 70 + 16 * j,
            r = Math.hypot(x - 420, (y - 255) * 1.45);
          const v = Math.cos(r / 25 + 1.8 * Math.sin((x + y) / 87));
          return v < -0.82 ? '' : circle(x, y, 2.5 + (v + 1) * 2.15);
        }),
      );
      silk =
        folio('ECHO FIELD') +
        type(36, 467, '18 / 16') +
        type(687, 467, 'MATRIX') +
        line(244, 475, 636, 475, 2.5);
      break;
    }
    case 5: {
      covered = grid() + box(304, 141, 232, 232, 29);
      exposed =
        repeat(4, (k) =>
          move(
            420,
            260,
            repeat(10, (i) => {
              const r = 83 + i * 15;
              return p('M' + xy(-r + 60, -r) + 'h' + (2 * r - 80) + 'l20 20v14', 4) + circle(r, -r + 34, 6);
            }),
            90 * k,
          ),
        ) +
        box(378, 218, 84, 84, 9, 6) +
        cross(420, 260, 23) +
        repeat(2, (k) =>
          move(
            420,
            260,
            repeat(9, (i) => p('M-385 ' + (-98 + 22 * i) + 'h' + (67 + i * 5) + 'l25 25', 5)),
            180 * k,
          ),
        );
      silk = folio('BUS') + type(725, 467, '9X2') + type(36, 467, 'AXIS') + cross(129, 108) + cross(711, 412);
      break;
    }
    case 6: {
      const coast = (x, y, r) =>
        'M' +
        repeat(96, (i) => {
          const a = (i * Math.PI) / 48,
            R = r * (1 + 0.14 * Math.sin(3 * a + r / 70) + 0.058 * Math.cos(7 * a));
          return xy(x + 1.38 * R * Math.cos(a), y + R * Math.sin(a)) + ' ';
        }) +
        'Z';
      covered = p(coast(411, 249, 183));
      silk =
        folio('RELIEF') +
        type(701, 464, 'M / 25') +
        repeat(19, (i) => p(coast(411, 249, 23 + 9 * i), i % 5 ? 2.6 : 5)) +
        repeat(8, (i) => line(50, 401 - i * 22, 50 + (i % 4 ? 12 : 24), 401 - i * 22));
      exposed =
        circle(411, 249, 10) +
        move(766, 136, p('M0 -39L16 27L0 15L-16 27Z')) +
        repeat(4, (i) => box(40 + i * 40, 461, 34, 10));
      break;
    }
    case 7: {
      covered = repeat(11, (i) => box(39 + i * 70, 96, 57, 330));
      silk =
        folio('PITCH / MM') +
        type(58, 141, '37.50', 164, 18, 0.9) +
        repeat(76, (i) => line(45 + i * 10, 450, 45 + i * 10, i % 10 === 0 ? 400 : i % 5 ? 435 : 417)) +
        repeat(8, (i) => type((i ? 31 : 40) + i * 100, 465, String(i * 10)));
      exposed = line(42, 83, 799, 83, 6) + p('M405 352H435L420 382Z') + circle(772, 365, 13, 4);
      break;
    }
    case 8: {
      covered = repeat(17, (i) => line(80 + i * 42, 93, 80 + i * 42, 469, 5));
      // An arch removed from a continuous silkscreen field.
      silk = '<path fill-rule="evenodd" d="M71 72H769V448H71Z M240 438V285A180 180 0 0 1 600 285V438Z"/>';
      silk += type(36, 34, 'PORTICO') + type(763, 465, id);
      exposed =
        circle(420, 240, 79) +
        repeat(10, (i) => line(260 + i * 9, 335 + i * 10, 580 - i * 9, 335 + i * 10, 5));
      break;
    }
    case 9: {
      covered = repeat(16, (i) => line(59 + i * 48, 80, 59 + i * 48, 438, 12));
      for (let j = 0; j < 7; j++)
        for (let i = 0; i < 14; i++) {
          const x = 106 + 48 * i,
            y = 116 + 48 * j;
          if ((i + j) % 2)
            silk += move(
              x,
              y,
              repeat(3, (k) => line(-9 + k * 9, -18, -9 + k * 9, 18, 4)),
              45,
            );
          else
            exposed += move(
              x,
              y,
              repeat(3, (k) => line(-9 + k * 9, -18, -9 + k * 9, 18, 4)),
              -45,
            );
        }
      silk += folio('TWILL') + type(36, 465, 'WARP') + type(724, 465, 'WEFT');
      break;
    }
    case 10: {
      cuts = circle(513, 260, 118);
      covered =
        repeat(10, (i) => arc(513, 260, 161 + i * 8, 100, 260, 4)) +
        repeat(9, (i) => repeat(11, (j) => circle(60 + i * 40, 60 + j * 40, 2)));
      exposed =
        circle(513, 260, 131, 5) +
        arc(513, 260, 157, -85, 178, 11) +
        arc(513, 260, 181, 23, 280, 4) +
        polar(513, 260, 198, 214, 90) +
        circle(224, 260, 54, 4) +
        circle(224, 260, 41) +
        line(48, 260, 153, 260, 4);
      silk =
        folio('ORBIT') +
        type(36, 465, 'D / 23.6') +
        star(141, 144, 22) +
        cross(775, 261) +
        star(247, 389, 10);
      break;
    }
    case 11: {
      for (let i = 0; i < 3; i++) {
        const x = 266 + i * 154;
        cuts += box(x - 28, 90, 56, 340, 28);
        exposed += repeat(4, (k) =>
          box(x - 40 - 9 * k, 78 - 9 * k, 80 + 18 * k, 364 + 18 * k, 40 + 9 * k, 4),
        );
      }
      covered = repeat(8, (i) => box(40 + 16 * i, 97, 8, 320) + box(680 + 16 * i, 97, 8, 320));
      silk =
        folio('SLITS') +
        type(743, 466, 'III') +
        type(36, 466, 'WEB') +
        repeat(3, (i) => cross(104, 185 + i * 75, 13));
      break;
    }
    case 12: {
      const scallops = repeat(6, () => 'a52 52 0 0 1 104 0a8 8 0 0 0 16 0');
      outline = box(0, 0, 840, 520, 16);
      cuts = p('M0 60Q0 52 8 52' + scallops + 'a52 52 0 0 1 104 0Q840 52 840 60V0H0Z');
      covered = repeat(7, (i) => box(16 + 120 * i, 82, 88, 343, 42));
      exposed = repeat(7, (i) =>
        move(
          60 + 120 * i,
          52,
          repeat(
            4,
            (j) =>
              arc(0, 0, 14 + 9 * j, 180, 360, 4) +
              line(-14 - j * 9, 0, -14 - j * 9, 305 + i * 8, 4) +
              line(14 + j * 9, 0, 14 + j * 9, 305 - i * 8, 4),
          ),
        ),
      );
      silk = type(36, 464, 'ARCADE') + type(762, 464, id) + repeat(7, (i) => circle(60 + 120 * i, 204, 6));
      break;
    }
    case 13: {
      cuts = box(192, 154, 50, 212, 25) + box(598, 154, 50, 212, 25);
      covered = box(330, 42, 180, 436, 21) + repeat(2, (i) => box(76 + i * 406, 60, 282, 400, 122, 6));
      exposed =
        repeat(2, (i) =>
          move(
            i ? 623 : 217,
            260,
            box(-38, -119, 76, 238, 38, 5) +
              repeat(
                12,
                (j) =>
                  line(-97, -155 + j * 28, -54, -155 + j * 28, 5) +
                  line(54, -155 + j * 28, 97, -155 + j * 28, 5),
              ) +
              repeat(3, (j) => box(-28, -160 - j * 14, 56, 7) + box(-28, 153 + j * 14, 56, 7)),
          ),
        ) + repeat(8, (i) => box(380, 118 + i * 38, 80, 19, 9));
      silk = folio('PAIR') + type(358, 462, 'C / C 40.6') + cross(72, 261, 19) + cross(768, 261, 19);
      break;
    }
    case 14: {
      covered = repeat(17, (i) => circle(420, 261, 88 + i * 10, 4));
      exposed =
        repeat(36, (i) =>
          move(420, 260, p('M-4 -68 L-10 -147 L0 ' + (i % 3 ? -180 : -225) + ' L10 -147 L4 -68Z'), i * 10),
        ) +
        circle(420, 260, 51, 5) +
        star(420, 260, 36) +
        repeat(2, (k) =>
          move(
            420,
            260,
            repeat(9, (i) => line(246 + i * 16, -44 + i * 5, 246 + i * 16, 44 - i * 5, 6)),
            180 * k,
          ),
        );
      silk =
        folio('HELIO') +
        type(36, 468, 'AU') +
        type(667, 468, 'EQUINOX') +
        star(126, 120, 13) +
        star(714, 400, 13);
      break;
    }
    case 15: {
      for (let i = 0; i < 10; i++)
        for (let j = 0; j < 5; j++) {
          const x = 96 + i * 72,
            y = 116 + j * 72;
          covered += move(
            x,
            y,
            repeat(6, (k) => arc(-36, -36, 8.5 + k * 11, 0, 90, 6) + arc(36, 36, 8.5 + k * 11, 180, 270, 6)),
            (i * i + j * 3 + i * j) % 7 < 3 ? 90 : 0,
          );
        }
      exposed = repeat(5, (i) => circle(96 + i * 144, 116 + i * 72, 9)) + line(42, 466, 315, 466, 6);
      silk = folio('UNDERPRINT') + type(613, 459, 'MASK / CU');
      break;
    }
    case 16: {
      covered =
        repeat(13, (i) =>
          move(
            420,
            265,
            p('M-362 0L-150 ' + (-168 + i * 12) + 'H150L362 0L150 ' + (168 - i * 12) + 'H-150Z', 6),
          ),
        ) + repeat(17, (i) => line(260 + i * 20, 83, 260 + i * 20, 447, 4));
      exposed =
        repeat(2, (i) => move(i ? 782 : 58, 265, circle(0, 0, 20) + circle(0, 0, 34, 4))) +
        box(398, 243, 44, 44, 6);
      silk = folio('OXIDE') + type(36, 466, 'CLEAR') + type(725, 466, 'FR4');
      break;
    }
    case 17: {
      covered = repeat(12, (i) => circle(415, 259, 100 + i * 11, 4)) + line(43, 259, 795, 259, 4);
      exposed = repeat(9, (i) => {
        const x = 84 + i * 84,
          y = 260 + 100 * Math.sin((i * Math.PI) / 4);
        return circle(x, y, 13 + 2 * i) + circle(x, y, 24 + 2 * i, 3);
      });
      silk =
        folio('LUNATION') +
        type(36, 466, 'PHASE / 09') +
        type(714, 466, 'HASL') +
        repeat(
          9,
          (i) => line(84 + i * 84, 81, 84 + i * 84, 109, 3) + line(84 + i * 84, 410, 84 + i * 84, 437, 3),
        );
      break;
    }
    case 18: {
      covered = grid();
      for (let i = 0; i < 17; i++) {
        const x = 64 + i * 38;
        silk += p('M' + xy(x, 413) + 'v-97l89 -129v-104', 8);
        exposed += p('M' + xy(x + 16, 413) + 'v-92l89 -129v-109', 6);
      }
      silk += folio('OFFSET') + type(36, 467, 'A + B') + type(686, 467, '1.60 MM');
      break;
    }
    case 19: {
      cuts = circle(91, 260, 29);
      covered = box(162, 23, 645, 474, 4) + box(26, 23, 122, 155, 49) + box(26, 342, 122, 155, 49);
      exposed =
        circle(91, 260, 42, 5) +
        type(209, 85, 'FR4', 134, 20, 1.05) +
        repeat(38, (i) => box(214 + i * 14, 346, i % 3 === 0 ? 8 : 4, i % 4 ? 65 : 85));
      silk =
        move(67, 467, type(0, 0, 'ARCHIVE', 18, 3), -90) +
        type(206, 274, 'LAMINATE / 019', 23, 4) +
        repeat(4, (i) => circle(693, 157, 16 + i * 15, 5)) +
        line(207, 322, 753, 322, 3) +
        type(205, 465, 'MATERIAL SAMPLE');
      break;
    }
    case 20: {
      covered = box(243, 106, 166, 230, 6);
      exposed =
        box(431, 106, 166, 230, 6) + repeat(6, (i) => line(57, 406 + i * 12, 405, 406 + i * 12, 3 + i * 0.5));
      silk =
        folio('SWATCH') +
        box(619, 106, 166, 230, 6) +
        ['MASK', 'RELIEF', 'ENIG', 'INK'].map((t, i) => type(56 + i * 188, 352, t)).join('') +
        repeat(6, (i) => line(436, 406 + i * 12, 785, 406 + i * 12, 2 + i * 0.5));
      silk += box(55, 106, 166, 230, 6, 3);
      break;
    }
  }
  return { covered, exposed, silk, cuts, outline };
}
function render(c) {
  const { covered, exposed, silk, cuts, outline } = compose(c);
  const [mask, tone] = palettes[c.mask],
    metal = c.finish === 'HASL' ? '#cbd1d3' : '#eac16e',
    ink = c.mask === '白色' ? '#191b1d' : '#fff5dc';
  const group = (key, color, contents) =>
    '<g data-layer="' + key + '" fill="' + color + '" color="' + color + '">' + contents + '</g>';
  const hole = c.id + '-open';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="84mm" height="52mm" viewBox="0 0 840 520" stroke-linecap="round" stroke-linejoin="round" role="img">
<title>${c.title}</title><desc>PCB Art Reference · CC BY 4.0 · creativecommons.org/licenses/by/4.0/ · pcbart.wiki-power.com/case/${c.id}/ · 84 × 52 mm concept only. Not CAM.</desc>
${cuts ? `<defs><mask id="${hole}" maskUnits="userSpaceOnUse" x="0" y="0" width="840" height="520"><rect width="840" height="520" fill="white"/>${group('cuts', 'black', cuts)}</mask></defs>` : ''}
<g${cuts ? ' mask="url(#' + hole + ')"' : ''}>
${group('board', mask, outline)}
${group('covered', tone, covered)}
${group('exposed', metal, exposed)}
${group('silk', ink, silk)}
</g></svg>`;
}
fs.mkdirSync(path.join(pub, 'examples'), { recursive: true });
for (const c of catalog.cases) fs.writeFileSync(path.join(pub, 'examples', c.id + '.svg'), render(c) + '\n');
fs.writeFileSync(path.join(pub, 'catalog.js'), 'window.PCB_ART_CATALOG = ' + JSON.stringify(catalog) + ';\n');
console.log('Rendered', catalog.cases.length, 'original specimens.');
