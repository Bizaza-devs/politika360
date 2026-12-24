// Makes public/globe/countries.json from Natural Earth (public domain). Run by hand when borders change:
//   npm i --no-save world-atlas topojson-client i18n-iso-countries && node scripts/globe-borders.mjs   (from web/)
import fs from "node:fs";
import * as topo from "topojson-client";
import iso from "i18n-iso-countries";
const t=JSON.parse(fs.readFileSync("node_modules/world-atlas/countries-50m.json"));const G=t.objects.countries.geometries;
const by=n=>G.find(g=>g.properties.name===n);
// Crimea is a separate polygon of Russia in Natural Earth; the UN General Assembly holds it to be part of Ukraine.
const ru=by("Russia"),ua=by("Ukraine");let moved=0;
ru.arcs=ru.arcs.filter(p=>{const f=topo.feature(t,{type:"Polygon",arcs:p}).geometry.coordinates[0];const x=f.reduce((a,c)=>a+c[0],0)/f.length,y=f.reduce((a,c)=>a+c[1],0)/f.length;
 if(x>32.4&&x<36.7&&y>44.2&&y<46.3){if(ua.type==="Polygon"){ua.type="MultiPolygon";ua.arcs=[ua.arcs]}ua.arcs.push(p);moved++;return false}return true});
console.log("moved",moved);
const r=v=>Math.round(v*100)/100;
// Rings that cross the 180th meridian go on past 180 degrees; one that circles the pole is closed along it.
const wrap=o=>{for(let i=2;i<o.length;i+=2){while(o[i]-o[i-2]>180)o[i]-=360;while(o[i]-o[i-2]<-180)o[i]+=360}
 const a=o[0],b=o[o.length-2];if(Math.abs(b-a)>300){const p=o[1]<0?-90:90;o.push(b,p,a,p)}for(let i=0;i<o.length;i+=2)o[i]=r(o[i]);return o};
const out=[];for(const g of G){const a2=g.id?iso.numericToAlpha2(g.id):{Kosovo:"XK",Somaliland:"SO","N. Cyprus":"CY"}[g.properties.name];const geo=topo.feature(t,g).geometry;if(!geo)continue;
 const polys=(geo.type==="Polygon"?[geo.coordinates]:geo.coordinates).map(p=>p.map(ring=>{const o=[];let l;for(const c of ring){const q=[r(c[0]),r(c[1])];if(!l||l[0]!==q[0]||l[1]!==q[1]){o.push(...q);l=q}}return wrap(o)})).filter(p=>p[0].length>=8);
 if(polys.length)out.push({code:a2??"",name:g.properties.name,polys})}
const inland=topo.mesh(t,t.objects.countries,(a,b)=>a!==b).coordinates.map(l=>l.flatMap(c=>[r(c[0]),r(c[1])]));
fs.writeFileSync("public/globe/countries.json",JSON.stringify({countries:out,borders:inland}));
console.log(out.length,out.filter(o=>!o.code).map(o=>o.name),fs.statSync("public/globe/countries.json").size);
