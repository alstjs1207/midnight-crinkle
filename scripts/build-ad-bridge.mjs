import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
export async function buildAdBridge(outfile){
 await build({absWorkingDir:fileURLToPath(new URL('../',import.meta.url)),entryPoints:['toss-ads-entry.mjs'],outfile,bundle:true,format:'esm',target:['es2020'],minify:true});
}
if(process.argv[1]===fileURLToPath(import.meta.url))await buildAdBridge(fileURLToPath(new URL('../toss-ads.js',import.meta.url)));
