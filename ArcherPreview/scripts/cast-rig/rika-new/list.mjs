// list.mjs FOLDER LIST.js NAME=FILE… : the files of the new Rika into FOLDER under names that carry their own contents (a changed file is never mistaken for the old one by any store on the way), what is
// there from before goes, and LIST.js (src/v03/rika-new/files-list.js) says what is where. Words (json) are marked: files.js reads them at the start.
import {createHash} from 'node:crypto';import {mkdirSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs';import path from 'node:path';
const [,,folder,list,...rows]=process.argv,files={},stay=new Set(),meta=JSON.parse(process.env.META||'{}');mkdirSync(folder,{recursive:true});
for(const row of rows){const i=row.indexOf('='),name=row.slice(0,i),from=row.slice(i+1),data=readFileSync(from),ext=path.extname(from),hash=createHash('sha256').update(data).digest('hex'),file=name.replace(/\.[^.]+$/,'')+'-'+hash.slice(0,8)+ext;writeFileSync(path.join(folder,file),data);stay.add(file);files[name]={file,bytes:data.length,...(ext==='.json'?{text:true}:{})};}
for(const file of readdirSync(folder))if(!stay.has(file))unlinkSync(path.join(folder,file));
const revision=createHash('sha256').update(JSON.stringify([files,meta])).digest('hex').slice(0,12);
writeFileSync(list,`// Made by scripts/cast-rig/rika-new/make.sh, not by hand: what lies in public/${meta.folder??'assets/rika-r1/'} and what each file is called in the code (files.js).\nexport default Object.freeze(${JSON.stringify({revision,folder:meta.folder??'assets/rika-r1/',files,meta:Object.fromEntries(Object.entries(meta).filter(([k])=>k!=='folder'))},null,1)});\n`);
let sum=0;for(const [name,f] of Object.entries(files)){sum+=f.bytes;console.log(name.padEnd(20),f.file.padEnd(34),f.bytes);}console.log('together',sum,'revision',revision);
