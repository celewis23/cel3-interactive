import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const execute = promisify(execFile);
export async function validateWindows(filename) {
  if (process.platform !== 'win32') throw Error('Windows MSI validation requires a Windows worker');
  const directory = await mkdtemp(join(tmpdir(), 'cel3-msi-validation-'));
  try {
    const {stdout} = await execute('pwsh.exe', ['-NoProfile','-NonInteractive','-File',join(dirname(fileURLToPath(import.meta.url)),'windows-validation.ps1'),'-InstallerPath',resolve(filename),'-WorkDirectory',directory], {
      windowsHide:true, timeout:270000, maxBuffer:1048576,
      env:Object.fromEntries(['PATH','PATHEXT','SystemRoot','TEMP','TMP','COMSPEC'].filter(k=>process.env[k]).map(k=>[k,process.env[k]])),
    });
    return JSON.parse(stdout.trim());
  } finally { await rm(directory,{recursive:true,force:true}); }
}
if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await validateWindows(process.argv[2])));
