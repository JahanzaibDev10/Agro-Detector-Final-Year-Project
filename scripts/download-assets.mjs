import fs from 'node:fs/promises';
const dir='public/images';await fs.mkdir(dir,{recursive:true});
const assets={
 'field':'photo-1500382017468-9049fed747ef',
 'aerial':'photo-1560493676-04071c5f467b',
 'soil':'photo-1464226184884-fa280b87c399',
 'leaf':'photo-1518531933037-91b2f5f229cc',
 'wheat':'photo-1574323347407-f5e1ad6d020b',
 'cotton':'photo-1594736797933-d0501ba2fe65',
 'farmer':'photo-1625246333195-78d9c38ad449'
};
await Promise.all(Object.entries(assets).map(async([name,id])=>{try{const r=await fetch(`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${name==='field'?1800:900}&q=80`);if(!r.ok)throw new Error(`${r.status}`);await fs.writeFile(`${dir}/${name}.jpg`,Buffer.from(await r.arrayBuffer()));console.log('Saved',name);}catch(e){console.error('Failed',name,e.message);process.exitCode=1;}}));
