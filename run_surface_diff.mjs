import fs from 'node:fs';
import { execSync } from 'node:child_process';

const outFile = process.argv[2] || 'surface-win25.json';
const ps = `
$path = "C:\\Windows\\System32\\DWrite.dll"
$bytes = [IO.File]::ReadAllBytes($path)
$pe = [BitConverter]::ToInt32($bytes, 0x3C)
$magic = [BitConverter]::ToUInt16($bytes, $pe + 24)
$numSec = [BitConverter]::ToUInt16($bytes, $pe + 6)
$optSize = [BitConverter]::ToUInt16($bytes, $pe + 20)
$secOff = $pe + 24 + $optSize
$secs = @()
for ($i=0; $i -lt $numSec; $i++) {
  $o = $secOff + $i * 40
  $name = [Text.Encoding]::ASCII.GetString($bytes, $o, 8).TrimEnd([char]0)
  $vsize = [BitConverter]::ToUInt32($bytes, $o + 8)
  $vaddr = [BitConverter]::ToUInt32($bytes, $o + 12)
  $rsize = [BitConverter]::ToUInt32($bytes, $o + 16)
  $rptr  = [BitConverter]::ToUInt32($bytes, $o + 20)
  $secs += @{ name=$name; vaddr=$vaddr; vsize=$vsize; rptr=$rptr; rsize=$rsize }
}
function RvaToOff($rva) {
  foreach ($s in $secs) {
    if ($rva -ge $s.vaddr -and $rva -lt ($s.vaddr + [Math]::Max($s.vsize, $s.rsize))) {
      return $s.rptr + ($rva - $s.vaddr)
    }
  }
  return -1
}
function ReadCstr($off) {
  $end = $off
  while ($bytes[$end] -ne 0) { $end++ }
  return [Text.Encoding]::ASCII.GetString($bytes, $off, $end - $off)
}
# Data directories in PE32+ start at pe + 24 + 112
$ddBase = $pe + 24 + 112
$expRva = [BitConverter]::ToUInt32($bytes, $ddBase + 0)
$impRva = [BitConverter]::ToUInt32($bytes, $ddBase + 8)
$tlsRva = [BitConverter]::ToUInt32($bytes, $ddBase + 72)
$delayRva = [BitConverter]::ToUInt32($bytes, $ddBase + 104)

$imports = @{}
if ($impRva -ne 0) {
  $ioff = RvaToOff $impRva
  while ($true) {
    $origFirst = [BitConverter]::ToUInt32($bytes, $ioff)
    $nameRva   = [BitConverter]::ToUInt32($bytes, $ioff + 12)
    $firstThunk = [BitConverter]::ToUInt32($bytes, $ioff + 16)
    if ($nameRva -eq 0) { break }
    $dll = ReadCstr (RvaToOff $nameRva)
    $tRva = if ($origFirst -ne 0) { $origFirst } else { $firstThunk }
    $toff = RvaToOff $tRva
    $fns = @()
    while ($true) {
      $val = [BitConverter]::ToUInt64($bytes, $toff)
      if ($val -eq 0) { break }
      if (($val -band 0x8000000000000000) -ne 0) {
        $fns += "ORD#" + ($val -band 0xFFFF)
      } else {
        $fns += ReadCstr ((RvaToOff ([int]$val)) + 2)
      }
      $toff += 8
    }
    $imports[$dll] = $fns
    $ioff += 20
  }
}

$delayImports = @{}
if ($delayRva -ne 0) {
  $doff = RvaToOff $delayRva
  while ($true) {
    $nameRva = [BitConverter]::ToUInt32($bytes, $doff + 4)
    $intRva  = [BitConverter]::ToUInt32($bytes, $doff + 16)
    if ($nameRva -eq 0) { break }
    $dll = ReadCstr (RvaToOff $nameRva)
    $toff = RvaToOff $intRva
    $fns = @()
    while ($true) {
      $val = [BitConverter]::ToUInt64($bytes, $toff)
      if ($val -eq 0) { break }
      if (($val -band 0x8000000000000000) -ne 0) {
        $fns += "ORD#" + ($val -band 0xFFFF)
      } else {
        $fns += ReadCstr ((RvaToOff ([int]$val)) + 2)
      }
      $toff += 8
    }
    $delayImports[$dll] = $fns
    $doff += 32
  }
}

$exports = @()
if ($expRva -ne 0) {
  $eoff = RvaToOff $expRva
  $numNames = [BitConverter]::ToUInt32($bytes, $eoff + 24)
  $namesRva = [BitConverter]::ToUInt32($bytes, $eoff + 32)
  $noff = RvaToOff $namesRva
  for ($i=0; $i -lt $numNames; $i++) {
    $nrva = [BitConverter]::ToUInt32($bytes, $noff + $i*4)
    $exports += ReadCstr (RvaToOff $nrva)
  }
}

$vi = (Get-Item $path).VersionInfo
$res = @{
  path = $path
  size = $bytes.Length
  version = $vi.FileVersion
  magic = ("0x{0:X}" -f $magic)
  tlsRva = $tlsRva
  sections = $secs
  exports = $exports
  imports = $imports
  delayImports = $delayImports
  totalImportCount = ($imports.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum
  totalDelayImportCount = ($delayImports.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum
}
$res | ConvertTo-Json -Depth 6
`;
const out = execSync(`powershell -NoProfile -Command -`, { input: ps, encoding: 'utf8', maxBuffer: 10*1024*1024 });
fs.writeFileSync(outFile, out);
