import { writeFileSync, mkdirSync } from 'node:fs'
mkdirSync('public/icons', { recursive: true })
const icons = [
  [
    '43dfaa',
    '006548',
    '<path d="M23 90 61 22q3-5 7 1l39 67H83L65 56 43 90Z"/><path fill="#abffd9" d="m69 91 13-24 14 24Z"/><circle cx="90" cy="32" r="9" fill="#fff790"/>',
  ],
  [
    'fc4d83',
    'ae16db',
    '<path d="M25 59v13m13-29v43m13-60v76m13-55v34m13-48v62m13-49v35m13-24v16" stroke="white" stroke-width="8" stroke-linecap="round"/>',
  ],
  [
    '28416a',
    '070a22',
    '<path fill="#31eae2" d="M21 88 44 38h23L46 88Z"/><path fill="#ff538a" d="M49 88 72 38h22L72 88Z"/><path d="M70 88 95 38l13 14-19 36Z"/>',
  ],
  [
    '70dffe',
    '0d79ff',
    '<circle fill="#ffcf38" cx="76" cy="46" r="24"/><path d="M32 94a18 18 0 0 1 0-36 27 27 0 0 1 53-1 19 19 0 1 1 7 37Z"/>',
  ],
  [
    '679dff',
    '4b32e3',
    '<path d="M23 61C23 12 106 11 106 61 106 83 82 106 34 99L41 88Q23 78 23 61"/><path fill="none" stroke="#5657ef" d="M45 63Q62 85 83 57" stroke-width="8" stroke-linecap="round"/>',
  ],
  [
    'ffdc50',
    'ff7c17',
    '<path fill="#ffe88c" d="M18 40Q18 34 25 34h28l9 9h40q7 0 7 8v38H18Z"/><rect x="17" y="52" width="94" height="50" rx="9"/>',
  ],
  [
    '192044',
    '040811',
    '<path d="M92 88A41 41 0 0 1 50 22 42 42 0 1 0 92 88" fill="#a9a6ff"/><path d="m80 23 5 15 14 4-14 6-5 16-6-16-14-6 14-4Z"/>',
  ],
  ['ff715c', 'e41042', '<path d="M37 27q-10-5-10 9v56q0 14 10 9l58-32q10-6 0-12Z"/>'],
  [
    '51da99',
    '0082a5',
    '<circle cx="64" cy="64" r="35" stroke="white" stroke-width="9" fill="none"/><path d="m87 40-13 34-34 13 12-35Z"/>',
  ],
  [
    '3b3139',
    '101013',
    '<circle cx="63" cy="62" r="31" stroke="white" stroke-width="9" fill="none"/><circle cx="97" cy="28" r="7" fill="#ff7b53"/>',
  ],
  ['ff9747', 'e64027', '<path d="m20 51 28 27 56-53v26L49 104 20 77Z"/>'],
  [
    '9a74ff',
    '5423c6',
    '<path d="M28 35Q46 23 60 38V99Q45 86 28 94ZM68 38Q83 23 101 35V94Q83 86 68 99Z"/>',
  ],
]
for (const [i, [a, b, shape]] of icons.entries()) {
  writeFileSync(
    'public/icons/' + (i + 12) + '.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="white"><defs><linearGradient id="g" x2="0.2" y2="1"><stop stop-color="#' +
      a +
      '"/><stop offset="1" stop-color="#' +
      b +
      '"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/>' +
      shape +
      '</svg>',
  )
}
