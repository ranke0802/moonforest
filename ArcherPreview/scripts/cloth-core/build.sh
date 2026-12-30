#!/bin/bash
# build.sh : cloth.c -> ../../src/v03/cloth-core-wasm.js (needs clang and wasm-ld; the result is committed, nobody else needs a compiler)
cd "$(dirname "$0")" && T=$(mktemp) && clang --target=wasm32 -O2 -msimd128 -ffp-contract=off -fno-math-errno -nostdlib -fno-builtin -Wl,--no-entry -Wl,--strip-all -Wl,--export-memory -Wl,--stack-first \
 -z stack-size=4096 -Wl,--initial-memory=65536 -Wl,--max-memory=65536 -o "$T" cloth.c && node -e '
const fs=require("fs"),crypto=require("crypto"),bytes=fs.readFileSync(process.argv[1]),source=fs.readFileSync("cloth.c");
fs.writeFileSync("../../src/v03/cloth-core-wasm.js","// Made by scripts/cloth-core/build.sh from cloth.c (sha256 "+crypto.createHash("sha256").update(source).digest("hex").slice(0,16)+"), "+bytes.length+" bytes. Do not edit.\nexport const CLOTH_CORE=\x27"+bytes.toString("base64")+"\x27;\n");
console.log(bytes.length,"bytes")' "$T"; rm -f "$T"
