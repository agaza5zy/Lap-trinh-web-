import {spawn} from 'node:child_process';
const npm=process.platform==='win32'?'npm.cmd':'npm';
const children=[spawn(npm,['run','dev:api'],{stdio:'inherit',shell:process.platform==='win32'}),spawn(npm,['run','dev:web'],{stdio:'inherit',shell:process.platform==='win32'})];
let stopped=false;
function stop(){if(stopped)return;stopped=true;for(const p of children)p.kill();}
process.on('SIGINT',stop);process.on('SIGTERM',stop);for(const p of children)p.on('exit',()=>{stop();});
