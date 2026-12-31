// Frasi da registrare: scrive frasi.json. Poi: python strumenti/voce.py modello.onnx (serve piper-tts e ffmpeg).
import fs from 'fs'; const M=await import('../motore/index.js');
const DETTO={Twizzle:'Tuìzzol',Mohawk:'Mòuoc',Choctaw:'Cioctò',swing:'suìng','Chassé':'Sciassé',Crossover:'Crossòver','Cross Roll':'Cros rol','Swing Roll':'Suìng rol','1 giro':'un giro','2 giri':'due giri'};
const di=s=>({L:'sinistro',R:'destro'})[s[0]], come=s=>`${s[2]==='F'?'avanti':'indietro'} ${s[3]==='O'?'esterno':'interno'}`;
const f={};
for(const e of M.CATALOGO){ let n=M.nome(e,'it'); for(const [a,b] of Object.entries(DETTO)) n=n.replace(a,b);
 const a=e.ingresso,b=e.uscita; const esci=a[0]!==b[0]?`Esci ${di(b)}, ${come(b)}.`:come(a)===come(b)?'':`Esci ${come(b)}.`;
 f[e.id]=`${n}. ${di(a)[0].toUpperCase()+di(a).slice(1)}, ${come(a)}. ${esci}`.trim(); }
fs.writeFileSync('frasi.json',JSON.stringify(f)); console.log(Object.keys(f).length, f['twizzle-1-L-FO']??Object.values(f)[50]);
