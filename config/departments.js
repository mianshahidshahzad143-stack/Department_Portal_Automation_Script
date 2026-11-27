// ===========================================================================
// CENTRAL CONFIG — scheme name + department list + credentials
//
// YAHAN EDIT KARO aur save karo. Pura flow isi file se chalta hai.
// (Real env var > .env > yahan diya default — env override optional hai.)
// ===========================================================================

// 1) Scheme name — jis scheme par process karna hai.
//    Yahan likho, ya run par poocha jayega (run-flow.js).
const SCHEME_NAME = 'LDA Final';

// 2) Departments — har department ka naam, email, password, aur
//    docCheckCount (kitne documents check karne hain; 0 = jitne hon).
const DEPARTMENTS = [
  {
    name: 'Irrigation Department',
    email: 'irrigation@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0
  },
  {
    name: 'Water & Sanitation Agency (WASA)',
    email: 'wasa@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0
  },
  {
    name: 'Traffic Engineering & Transport Planning Agency (TEPA)',
    email: 'tepa@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0
  },
  {
    name: 'Additional Deputy Commissioner Revenue (ADCR)',
    email: 'adcr@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0
  },
  {
    name: 'Engineering PHS',
    email: 'phs@yopmail.com',
    password: 'Password@123',
    docCheckCount: 0
  }
];

module.exports = { SCHEME_NAME, DEPARTMENTS };