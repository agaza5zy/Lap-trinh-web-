import fs from 'node:fs'
const out = new URL('./public/', import.meta.url)
fs.mkdirSync(new URL('rooms/', out), { recursive: true })
let seed = 437
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" rx="${r}"/>`
const path = (d, c) => `<path d="${d}" fill="${c}"/>`
const grad = (id, a, b) =>
  `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
const defs = `<defs>${grad('sky', '#96b4b4', '#ffe3b0')}${grad('mist', '#ffffff00', '#fff4d299')}${grad('wood', '#b8794d', '#633421')}${grad('glass', '#ffeab4', '#ee944d')}${grad('bed', '#fffaf0', '#d9cabb')}${grad('blanket', '#89a397', '#345e55')}
<radialGradient id="sun"><stop stop-color="#fff4c8"/><stop offset="1" stop-color="#ffcf8b00"/></radialGradient>
<filter id="paper"><feTurbulence baseFrequency=".52" numOctaves="3" stitchTiles="stitch"/></filter>
<g id="pine">${rect(-1, -87, 2, 87, 'currentColor')}${repeat(12, (i) => path('M0 ' + (-100 + i * 6) + 'l-' + (4 + i * 1.4) + ' ' + (14 + i * 0.8) + ' 5 -3 -3 4 ' + (2 + i * 1.4) + ' -3 ' + (4 + i * 1.4) + ' 2 -3 -4 4 2Z', 'currentColor'))}</g></defs>`
const pine = (x, y, h, c) =>
  `<use href="#pine" x="0" color="${c}" transform="translate(${x} ${y}) scale(${h / 100})"/>`
const save = (name, w, h, s) =>
  fs.writeFileSync(
    new URL(name + '.svg', out),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${defs}${s}<rect width="100%" height="100%" filter="url(#paper)" opacity=".09"/></svg>`.replace(
      /(\d+\.\d{2})\d+/g,
      '$1',
    ),
  )
const sky =
  rect(0, 0, 1600, 600, 'url(#sky)') +
  '<circle cx="1070" cy="171" r="390" fill="url(#sun)"/><circle cx="1070" cy="171" r="61" fill="#fff4cf"/>'
const mountains = ['#9baaa0', '#79958d', '#507e76', '#305e58', '#18443f', '#123934']
  .map((c, i) => {
    const y = (x) =>
      Math.round(
        193 +
          58 * i +
          Math.sin(x / 145 + i * 2) * 49 +
          Math.cos(x / 74 + i) * 19 +
          Math.sin(x / 31) * 6 +
          rand() * 6,
      )
    return (
      path('M0 660 ' + repeat(202, (j) => 'L' + j * 8 + ' ' + y(j * 8)) + ' V660Z', c) +
      (i > 0 ? repeat(195, (j) => pine(j * 8.4, y(j * 8.4) + 11, 10 + rand() * i * 11, c)) : '') +
      (i < 4 ? rect(0, 135 + i * 55, 1600, 185, 'url(#mist)') : '')
    )
  })
  .join('')
const windowPane = (x, y, w, h) =>
  rect(x - 4, y - 4, w + 8, h + 8, '#493124') +
  rect(x, y, w, h, 'url(#glass)') +
  rect(x + w / 2 - 2, y, 4, h, '#6d442d') +
  rect(x, y + h * 0.4, w, 3, '#6d442d')
const lodge =
  rect(976, 368, 360, 151, 'url(#wood)') +
  repeat(17, (i) => rect(976, 370 + i * 9, 360, 1, '#57301f88')) +
  path('M932 389L1032 269H1280L1380 389Z', '#203934') +
  repeat(12, (i) => rect(1040 + i * 19, 275, 2, 108, '#172d28')) +
  rect(1230, 246, 32, 83, '#573e31') +
  path('M973 512V375L1077 262 1183 375V512Z', 'url(#wood)') +
  path('M927 396L1077 233 1228 396H1195L1077 268 961 396Z', '#172e2a') +
  path('M940 396L1077 246 1216 396H1207L1077 256 948 396Z', '#cb9870') +
  path('M1004 372L1077 289 1151 372Z', 'url(#glass)') +
  rect(1073, 288, 8, 104, '#633b27') +
  rect(1031, 338, 93, 6, '#633b27') +
  repeat(3, (i) => windowPane(1004 + i * 52, 388, 42, 91)) +
  repeat(2, (i) => windowPane(1204 + i * 61, 404, 42, 58)) +
  rect(954, 500, 398, 15, '#3b2d21') +
  repeat(31, (i) => rect(958 + i * 13, 456, 4, 45, '#412e23')) +
  rect(954, 453, 398, 7, '#412e23')
save(
  'valley',
  1600,
  640,
  sky +
    mountains +
    pine(1350, 530, 376, '#163932') +
    pine(1299, 463, 235, '#21483e') +
    pine(880, 555, 310, '#173e37') +
    lodge +
    path('M0 506Q280 455 632 529T1335 489L1600 379V650H0Z', '#102f2d') +
    repeat(24, (i) => pine(615 + i * 15, 620, 95 + rand() * 155, '#113731')) +
    repeat(19, (i) => pine(1320 + i * 19, 620, 128 + rand() * 345, '#102f2d')) +
    repeat(16, (i) => pine(i * 24, 575, 300 + rand() * 356, '#0f3431')) +
    repeat(6, (i) =>
      path(
        'M' + (835 + i * 27) + ' ' + (143 + Math.sin(i) * 22) + 'q7 -2 12 5q3 -8 13 -9q-9 4 -12 12Z',
        '#405a52',
      ),
    ),
)
for (const [i, code] of ['SGL_STD', 'SGL_DLX', 'DBL_STD', 'DBL_DLX', 'STAFF'].entries()) {
  const deluxe = i % 2,
    wide = i > 1,
    x = wide ? 124 : 191,
    w = wide ? 586 : 423
  const pillow = (x, y, w) =>
    rect(x, y, w, 70, 'url(#bed)', 15) + rect(x + 6, y + 6, w - 12, 56, '#fffcf3', 12)
  const scene =
    rect(0, 0, 900, 600, ['#d9c4a6', '#879a8a', '#dbc5ac', '#365a51', '#dbd1b2'][i]) +
    rect(0, 406, 900, 200, 'url(#wood)') +
    repeat(14, (j) => path('M' + j * 70 + ' 406l' + (j - 7) * 15 + ' 200h-2Z', '#5e3824')) +
    rect(602, 0, 298, 403, '#503b30') +
    '<svg x="620" y="0" width="280" height="385" viewBox="550 0 630 570" preserveAspectRatio="xMidYMid slice">' +
    sky +
    mountains +
    '</svg>' +
    rect(769, 0, 10, 399, '#473626') +
    rect(602, 201, 300, 8, '#473626') +
    repeat(6, (j) => path('M' + (560 + j * 16) + ' 0h20l-8 425h-27Z', j % 2 ? '#d8c6a8' : '#efe1c4')) +
    rect(x - 65, 218, w + 83, 222, 'url(#wood)', 8) +
    repeat(8, (j) => rect(x - 58, 232 + j * 19, w + 68, 2, '#6a3d2899')) +
    rect(x - 54, 445, w + 115, 92, '#503126', 6) +
    rect(x - 57, 433, w + 121, 77, 'url(#bed)', 11) +
    path('M' + x + ' 330h' + w + 'l66 124H' + (x - 57) + 'Z', '#fff9ec') +
    repeat(wide ? 2 : 1, (k) => pillow(x + 14 + (k * w) / 2, 285, wide ? w * 0.45 : w * 0.73)) +
    path(
      'M' + (x - 34) + ' 392h' + (w + 70) + 'l33 64v51H' + (x - 60) + 'v-51Z',
      deluxe ? 'url(#blanket)' : 'url(#wood)',
    ) +
    rect(x - 58, 452, w + 124, 7, '#ffffff55') +
    rect(35, 382, 108, 89, '#5f3b28') +
    rect(27, 375, 124, 12, '#9e6843') +
    rect(85, 0, 3, 240, '#443322') +
    '<circle cx="87" cy="244" r="108" fill="url(#sun)"/>' +
    path('M46 255L67 200H108L127 255Z', '#ffedbc') +
    rect(245, 37, 219, 143, '#694a30') +
    rect(251, 43, 207, 131, '#f7efd9') +
    path('M267 159L324 89 384 159Z', '#8ca095') +
    path('M315 159L391 78 448 159Z', '#4f7568') +
    '<circle cx="352" cy="82" r="18" fill="#da985b"/>' +
    rect(807, 420, 65, 75, '#a86439', 12) +
    repeat(
      10,
      (j) =>
        `<ellipse cx="839" cy="400" rx="14" ry="83" transform="rotate(${j * 15 - 70} 839 423)" fill="${j % 2 ? '#315345' : '#55725a'}"/>`,
    )
  save('rooms/' + code, 900, 600, scene)
}
