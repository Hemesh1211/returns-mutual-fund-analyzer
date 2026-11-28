import {mkdir,cp,rm} from "node:fs/promises";
await rm("dist",{recursive:true,force:true});await mkdir("dist",{recursive:true});
for(const p of ["index.html","styles.css","data.js","amc-aum.js","js","css","manifest.webmanifest","sw.js","icon.svg","_headers"])await cp(p,"dist/"+p,{recursive:true});
