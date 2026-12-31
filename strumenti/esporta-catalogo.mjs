// Rigenera motore/catalogo.json e catalogo-da-validare.md dal catalogo.
import { writeFileSync } from 'node:fs';
import { CATALOGO, FAMIGLIE, nome } from '../motore/index.js';

const radice = new URL('../', import.meta.url);
writeFileSync(new URL('motore/catalogo.json', radice), JSON.stringify({ famiglie: FAMIGLIE, elementi: CATALOGO }, null, 1) + '\n');

const righe = ['# Catalogo da validare', '',
  `${CATALOGO.length} varianti. Le note "Da confermare" sono scelte che i documenti lasciavano aperte.`, ''];
for (const f of FAMIGLIE) {
  righe.push(`## ${f.it} (${f.isu})`, '');
  if (f.daConfermare) righe.push(`**Da confermare:** ${f.daConfermare}`, '');
  righe.push('| Variante | Ingresso | Uscita | Rotazione | Livello |', '|---|---|---|---|:---:|');
  for (const e of CATALOGO.filter(e => e.famiglia === f.id))
    righe.push(`| ${nome(e)} | ${e.ingresso} | ${e.uscita} | ${e.senso === 'CW' ? 'oraria' : e.senso ? 'antioraria' : '—'} | ${e.livello} |`);
  righe.push('');
}
writeFileSync(new URL('catalogo-da-validare.md', radice), righe.join('\n'));
