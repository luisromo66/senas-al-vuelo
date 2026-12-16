// Stand-in for the MediaPipe bundle: a detector that "sees" the model hand making window.__stubLetter
// (or no hand when it is empty). With Chrome's fake webcam it drives the real camera code path.
import { core } from './load.mjs';
const { POSES, buildHand, handToLandmarks, STATIC_LETTERS } = core();
const data = {};
for (const L of STATIC_LETTERS) data[L] = handToLandmarks(buildHand(POSES[L]), { cx: 0.42, cy: 0.62, size: 0.17, aspect: 4 / 3 });
export const stub = `const POSES=${JSON.stringify(data)};
export const FilesetResolver={forVisionTasks:async(p)=>({base:p})};
export const HandLandmarker={createFromOptions:async(fs,o)=>{window.__mpOpts=o;return{detectForVideo(v,ts){window.__mpCalls=(window.__mpCalls||0)+1;if(typeof ts!=='number'||!(v instanceof HTMLVideoElement))throw new Error('bad args');
const p=POSES[window.__stubLetter];if(!p)return{landmarks:[],worldLandmarks:[],handedness:[]};return{landmarks:[p.image],worldLandmarks:[p.world],handedness:[[{categoryName:'Right',score:.98}]]};},close(){}};}};`;
export const cors = { 'access-control-allow-origin': '*' };
export const FAKE_CAMERA = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
export const useStub = (page) => page.route('https://cdn.jsdelivr.net/**/vision_bundle.mjs', (route) => route.fulfill({ status: 200, headers: cors, contentType: 'text/javascript', body: stub }));
