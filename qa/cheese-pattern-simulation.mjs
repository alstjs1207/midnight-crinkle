// Legacy entry point. There is no classic/pattern split: every cat uses cues.
import {runReachabilityCli} from './stage-reachability.mjs';
await runReachabilityCli({catIds:['cheese'],write:false});
