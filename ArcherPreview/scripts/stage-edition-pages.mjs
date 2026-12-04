// Stages the 0.3-only site for GitHub Pages (edition-deployment.mjs).
import {resolve} from 'node:path';
import {stageEdition} from './edition-deployment.mjs';
import {verifySourceProvenance} from './source-provenance.mjs';
console.log(JSON.stringify(await stageEdition(resolve(import.meta.dirname,'../..'),resolve(process.argv[2]??'_site'),{verifyProvenance:verifySourceProvenance})));
