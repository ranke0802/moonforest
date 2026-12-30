// Browser entry for the 0.3 shell (styles + boot). Tests import boot.js.
import './v03.css';
import './save-transfer.css';
import './accessibility.css';
import './reward-fx.css';
import './quiet-motion.css';
import {markQuietMotion} from './quiet-motion.js';
// Before anything of it is shown.
markQuietMotion();
export {setupV03} from './boot.js';
export {setupHudTooltips} from './hud-tooltips.js';
