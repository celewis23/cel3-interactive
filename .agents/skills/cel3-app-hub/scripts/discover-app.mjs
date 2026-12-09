// Read-only starting inventory; absence of a match does not prove platform support is absent.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'.');
const exists=p=>fs.existsSync(path.join(root,p));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const pkg=exists('package.json')?JSON.parse(read('package.json')):{};
const deps={...pkg.dependencies,...pkg.devDependencies};
const frameworks=[];
for(const [dependency,label] of [['next','Next.js'],['react-native','React Native'],['@capacitor/core','Capacitor'],['electron','Electron']])if(deps[dependency])frameworks.push(label);
if(exists('pubspec.yaml')&&/flutter:/.test(read('pubspec.yaml')))frameworks.push('Flutter');
const projects=fs.readdirSync(root).filter(n=>n.endsWith('.csproj'));
if(projects.length)frameworks.push(projects.some(n=>/<UseMaui>true<\/UseMaui>/.test(read(n)))?'.NET MAUI':'.NET');
const android=['app/build.gradle','app/build.gradle.kts','android/app/build.gradle','android/app/build.gradle.kts'].find(exists);
if(android&&!frameworks.length)frameworks.push('Native Android');
const gradle=android?read(android):'';
console.log(JSON.stringify({root,name:pkg.name||path.basename(root),frameworks,platformEvidence:{android:android||null,iosDirectory:exists('ios'),web:!!deps.next||exists('public/index.html'),desktop:!!deps.electron},androidPackage:gradle.match(/applicationId\s*(?:=\s*)?['"]([^'"]+)/)?.[1]||null,version:pkg.version||null,buildScripts:pkg.scripts||{},ciDirectory:exists('.github/workflows'),reviewRequired:['installed signing identity','storage and migration paths','notification/update providers','authorized deployed Hub contract']},null,2));
