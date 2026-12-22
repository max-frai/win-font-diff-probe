import fs from 'node:fs';

const outFile = process.argv[2] || 'surface-win25.json';
const buf = fs.readFileSync('C:\\Windows\\System32\\DWrite.dll');
const pe = buf.readInt32LE(0x3c);
const numSec = buf.readUInt16LE(pe + 6);
const optSize = buf.readUInt16LE(pe + 20);
const magic = buf.readUInt16LE(pe + 24);
const secOff = pe + 24 + optSize;
const secs = [];
for (let i = 0; i < numSec; i++) {
  const o = secOff + i * 40;
  secs.push({
    name: buf.subarray(o, o + 8).toString('ascii').replace(/\0+$/, ''),
    vsize: buf.readUInt32LE(o + 8),
    vaddr: buf.readUInt32LE(o + 12),
    rsize: buf.readUInt32LE(o + 16),
    rptr: buf.readUInt32LE(o + 20),
    chars: '0x' + buf.readUInt32LE(o + 36).toString(16),
  });
}
const rvaToOff = (rva) => {
  for (const s of secs) {
    if (rva >= s.vaddr && rva < s.vaddr + Math.max(s.vsize, s.rsize)) return s.rptr + (rva - s.vaddr);
  }
  return -1;
};
const cstr = (off) => {
  let e = off;
  while (e < buf.length && buf[e] !== 0) e++;
  return buf.subarray(off, e).toString('ascii');
};
const ddBase = pe + 24 + 112;
const expRva = buf.readUInt32LE(ddBase);
const impRva = buf.readUInt32LE(ddBase + 8);
const relocRva = buf.readUInt32LE(ddBase + 40);
const tlsRva = buf.readUInt32LE(ddBase + 72);
const delayRva = buf.readUInt32LE(ddBase + 104);

const imports = {};
if (impRva) {
  let off = rvaToOff(impRva);
  while (true) {
    const oft = buf.readUInt32LE(off);
    const nrva = buf.readUInt32LE(off + 12);
    const ft = buf.readUInt32LE(off + 16);
    if (!nrva) break;
    const dll = cstr(rvaToOff(nrva));
    let toff = rvaToOff(oft || ft);
    const fns = [];
    while (true) {
      const val = buf.readBigUInt64LE(toff);
      if (val === 0n) break;
      if ((val & (1n << 63n)) !== 0n) fns.push('ORD#' + (val & 0xffffn).toString());
      else fns.push(cstr(rvaToOff(Number(val)) + 2));
      toff += 8;
    }
    imports[dll] = fns;
    off += 20;
  }
}
const delayImports = {};
if (delayRva) {
  let off = rvaToOff(delayRva);
  while (true) {
    const nrva = buf.readUInt32LE(off + 4);
    const intRva = buf.readUInt32LE(off + 16);
    if (!nrva) break;
    const dll = cstr(rvaToOff(nrva));
    let toff = rvaToOff(intRva);
    const fns = [];
    while (true) {
      const val = buf.readBigUInt64LE(toff);
      if (val === 0n) break;
      if ((val & (1n << 63n)) !== 0n) fns.push('ORD#' + (val & 0xffffn).toString());
      else fns.push(cstr(rvaToOff(Number(val)) + 2));
      toff += 8;
    }
    delayImports[dll] = fns;
    off += 32;
  }
}
const exports = [];
if (expRva) {
  const eoff = rvaToOff(expRva);
  const numNames = buf.readUInt32LE(eoff + 24);
  const namesRva = buf.readUInt32LE(eoff + 32);
  const noff = rvaToOff(namesRva);
  for (let i = 0; i < numNames; i++) exports.push(cstr(rvaToOff(buf.readUInt32LE(noff + i * 4))));
}
const totalImports = Object.values(imports).reduce((a, b) => a + b.length, 0);
const totalDelay = Object.values(delayImports).reduce((a, b) => a + b.length, 0);
fs.writeFileSync(outFile, JSON.stringify({
  size: buf.length, magic: '0x' + magic.toString(16), tlsRva, relocRva, secs, exports,
  totalImports, totalDelay, imports, delayImports
}, null, 2));
