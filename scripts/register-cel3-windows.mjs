// Registers internal draft listings only. No release approval/publication.
import {readFileSync} from 'node:fs';
const firstParty=JSON.parse(readFileSync(new URL('../lib/app-hub/first-party.json',import.meta.url)));
const origin=process.env.HUB_PUBLIC_ORIGIN??'https://cel3interactive.com';
if(new URL(origin).protocol!=='https:')throw Error('HTTPS required');
export async function registerWindows(api,apply=false){
 const {applications}=await api('apps');const result=[];
 for(const source of firstParty){
  const slug=source.slug+'-windows',packageName=source.slug==='cel3-console'?'com.cel3.console.windows':'com.cel3.portal.windows';
  let app=applications.find(a=>a.slug===slug);
  if(app){if(app.platform!=='windows'||app.package_name!==packageName)throw Error('Windows registry identity mismatch');result.push(app);continue}
  if(applications.some(a=>a.package_name===packageName))throw Error('Conflicting Windows package listing');
  const android=applications.find(a=>a.slug===source.slug);
  const input={slug,name:source.name+' · Windows',subtitle:'Native Windows x64 app · MSI installer',description:source.description+' Native Windows desktop app with persistent device sign-in, optional tray alerts and user-confirmed in-app updates. Windows 10 build 19041 or newer, x64; Microsoft Edge WebView2 Runtime required. Initial beta MSI is unsigned (unknown Windows publisher). In-app updates verify the CEL3 Hub signature and installer checksum. Mac downloads are deferred.',publisher:'CEL3 Interactive',category:'Business',platform:'windows',visibility:'internal',status:'draft',package_name:packageName,launch_url:origin+source.path,icon_url:origin+'/icon-192.png',features:['Native Windows EXE installed by MSI','Saved device sign-in across updates','Verified in-app updates: install now or later','Optional alerts while running in the notification area'],screenshots:android?.screenshots??[]};
  if(apply){app=await api('apps','POST',input);result.push(app)}else result.push(input);
 }
 return result;
}
if(process.argv[1] && new URL(import.meta.url).pathname.replace(/^\//,'').replaceAll('/','\\').toLowerCase()===process.argv[1].replaceAll('/','\\').toLowerCase()){
 const key=process.env.HUB_PUBLISHER_KEY,cookie=process.env.HUB_OPERATOR_COOKIE;if(!key&&!cookie)throw Error('Set an organization-scoped publisher credential or owner cookie');
 const api=async(path,method='GET',body)=>{const response=await fetch(origin+'/api/app-hub/'+path,{method,redirect:'error',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{Authorization:'Bearer '+key})},body:body?JSON.stringify(body):undefined});const result=await response.json();if(!response.ok)throw Error('Registry request failed: '+response.status);return result};
 console.log(JSON.stringify(await registerWindows(api,process.argv.includes('--apply'))));
}
