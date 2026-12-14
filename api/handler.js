import { get, put, list } from '@vercel/blob';
import { createAdmin } from '../lib/admin.mjs';
import { STATIC_IMAGES } from '../lib/static-images.mjs';

// Vercel entry for /api/*, /data/site.js, /robots.txt, /sitemap.xml and /media/* (see vercel.json).
// Content and uploaded images live in the project's private Blob store.
const read=async pathname=>{const r=await get(pathname,{access:'private',useCache:false});if(!r)return null;return Buffer.from(await new Response(r.stream).arrayBuffer());};
const store={
 loadContent:async()=>{const b=await read('content.json');if(!b)throw new Error('content.json is missing from Blob storage');return JSON.parse(b.toString('utf8'));},
 saveContent:c=>put('content.json',JSON.stringify(c),{access:'private',allowOverwrite:true,contentType:'application/json'}),
 imageExists:async p=>!p.startsWith('media/')?STATIC_IMAGES.includes(p):!!(await list({prefix:p,limit:1})).blobs.find(b=>b.pathname===p),
 saveImage:async(name,bytes)=>{await put('media/'+name,bytes,{access:'private'});return 'media/'+name;},
 listImages:async()=>{const {blobs}=await list({prefix:'media/'});return [...STATIC_IMAGES,...blobs.map(b=>b.pathname)];},
 readMedia:name=>read('media/'+name),
};
let handle;
export default async function handler(req,res){
 handle??=createAdmin({store,password:process.env.RIVANE_ADMIN_PASSWORD,auth:process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?{publishableKey:process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}:null});
 const route=new URL(req.url,'http://x').searchParams.get('route')||'';
 return handle(req,res,route);
}
