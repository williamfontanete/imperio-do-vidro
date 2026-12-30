// node build.mjs release  -> gera update/ com um número de versão novo (é o que os celulares baixam)
// node build.mjs bundle   -> copia a versão atual para www/ (é o que vai dentro do APK)
// node build.mjs windows  -> o mesmo para windows/www/ (é o que vai dentro do instalador do Windows)
import fs from 'node:fs';import crypto from 'node:crypto';
const SHELL=1; // aumente só quando o jogo passar a depender de algo novo dentro do APK
const cmd=process.argv[2];
if(cmd==='release'){
  let s=fs.readFileSync('game/index.html','utf8');
  const swap=(a,b)=>{if(s.split(a).length!==2)throw Error('não achei: '+a);s=s.replace(a,()=>b)};
  swap('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js','three.min.js');
  swap('https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&display=swap','fonts.css');
  swap('maximum-scale=1,user-scalable=no','maximum-scale=1,user-scalable=no,viewport-fit=cover');
  const old=fs.existsSync('update/version.json')?JSON.parse(fs.readFileSync('update/version.json')):{v:0};
  const sha256=crypto.createHash('sha256').update(s).digest('hex');
  if(old.sha256===sha256){console.log('Nada mudou. Versão',old.v);process.exit()}
  const v=old.v+1,file=`game-${v}.html`;fs.mkdirSync('update',{recursive:true});
  for(const f of fs.readdirSync('update'))if(/^game-\d+\.html$/.test(f)&&+f.match(/\d+/)[0]<v-1)fs.rmSync('update/'+f);
  fs.writeFileSync('update/'+file,s);fs.writeFileSync('update/version.json',JSON.stringify({v,shell:SHELL,file,sha256})+'\n');console.log('Versão',v,'pronta');
}else if(cmd==='bundle'||cmd==='windows'){
  const win=cmd==='windows',D=win?'windows/www':'www';
  fs.rmSync(D,{recursive:true,force:true});fs.cpSync('assets',D,{recursive:true});
  const m=JSON.parse(fs.readFileSync('update/version.json'));fs.copyFileSync('update/'+m.file,D+'/game.html');fs.copyFileSync('update/version.json',D+'/version.json');fs.copyFileSync('loader.html',D+'/index.html');
  const repo=process.env.GITHUB_REPOSITORY,base=process.env.IV_BASE||(repo?`https://raw.githubusercontent.com/${repo}/main/update/`:'');
  fs.writeFileSync(D+'/config.js','self.IV_CONFIG='+JSON.stringify({shell:SHELL,base,...(win?{win:1}:{push:fs.existsSync('android/app/google-services.json')?1:0})})+'\n'+(win?fs.readFileSync('windows/ponte.js','utf8'):''));console.log((win?'Windows':'APK')+' com a versão',m.v,'| atualizações em',base||'(nenhum endereço)');
}else throw Error('use release, bundle ou windows');
