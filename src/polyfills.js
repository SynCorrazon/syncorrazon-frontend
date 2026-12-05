// simple-peer (via readable-stream) expects Node globals that webpack 5 /
// Create React App no longer provides in the browser.
import process from "process/browser";
import { Buffer } from "buffer";

window.process = window.process || process;
window.Buffer = window.Buffer || Buffer;
