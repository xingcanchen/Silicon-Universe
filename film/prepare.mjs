import {measure,traceFor} from '../src/memory/patterns.js';
import {cacheDefaults} from '../src/memory/cache.js';
import {design} from '../src/city/layout.js';
import {writeFileSync,mkdirSync} from 'node:fs';
mkdirSync('build',{recursive:true});
writeFileSync('build/layout.json',JSON.stringify(design()));
const pair=['mem-row','mem-column'].map(name=>measure(cacheDefaults,traceFor(name)));
writeFileSync('film/src/matrix.json',JSON.stringify(pair,null,2));
console.log('L1 hits',pair.map(x=>x.hits));
