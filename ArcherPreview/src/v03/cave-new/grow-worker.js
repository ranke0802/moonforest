// Grows the new cave beside the game (ready.js). One question, one answer; whoever asked ends the worker. Only sums are loaded here, no engine.
import {growForPage} from './ready.js';
self.onmessage=()=>{try{const {answer,transfer}=growForPage();self.postMessage(answer,transfer);}catch(error){self.postMessage({error:String(error?.stack??error).slice(0,600)});}};
