import fs from "node:fs";
import { execFileSync } from "node:child_process";

const outFile = process.argv[2] || "surface-win25.json";

// Compile dump_dwrite.cpp using MinGW g++ (preinstalled on GitHub windows-2025) or MSVC cl.exe
let dwriteFallback = null;
try {
  execFileSync("g++", ["-O2", "-std=c++17", "dump_dwrite.cpp", "-ldwrite", "-o", "dump_dwrite.exe"], { stdio: "inherit" });
  execFileSync("./dump_dwrite.exe", ["win25-dwrite-fallback.json"], { stdio: "inherit" });
  dwriteFallback = JSON.parse(fs.readFileSync("win25-dwrite-fallback.json", "utf8"));
} catch (e) {
  dwriteFallback = { err: String(e) };
}

// Also dump Windows FontSubstitutes and FontLink\SystemLink from Registry
let reg = null;
try {
  const psOut = execFileSync("pwsh", ["-NoProfile", "-Command", `
    $subs = @{}; (Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\FontSubstitutes").PSObject.Properties | Where-Object { $_.Name -notlike "PS*" } | ForEach-Object { $subs[$_.Name] = $_.Value }
    $links = @{}; (Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\FontLink\\SystemLink").PSObject.Properties | Where-Object { $_.Name -notlike "PS*" } | ForEach-Object { $links[$_.Name] = $_.Value }
    @{ fontSubstitutes = $subs; systemLink = $links } | ConvertTo-Json -Depth 4 -Compress
  `], { encoding: "utf8" });
  reg = JSON.parse(psOut);
} catch (e) {
  reg = { err: String(e) };
}

fs.writeFileSync(outFile, JSON.stringify({ dwriteFallback, reg }));
console.log("Wrote", outFile, "bytes=", fs.statSync(outFile).size);
