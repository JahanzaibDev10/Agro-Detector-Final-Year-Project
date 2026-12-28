import fs from 'node:fs/promises';
await fs.mkdir('public/fonts',{recursive:true});
for(const [name,url] of [['NotoNaskhArabic-Regular.ttf','https://raw.githubusercontent.com/notofonts/noto-fonts/main/hinted/ttf/NotoNaskhArabic/NotoNaskhArabic-Regular.ttf'],['LICENSE.txt','https://raw.githubusercontent.com/notofonts/noto-fonts/main/LICENSE']]){const r=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error(`${name}: ${r.status}`);await fs.writeFile('public/fonts/'+name,Buffer.from(await r.arrayBuffer()));console.log('Saved',name);}
