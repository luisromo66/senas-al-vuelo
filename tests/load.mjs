// Loads the plain-script source files into one scope and returns selected symbols.
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export function load(files, names) {
  const code = files.map(f => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
  return new Function(code + '\nreturn {' + names.join(',') + '};')();
}
export const core = () => load(['hand-model.js', 'classifier.js'],
  ['POSES', 'buildHand', 'handToLandmarks', 'mixPose', 'classifyHand', 'handFeatures', 'letterScores', 'createJudge', 'STATIC_LETTERS', 'DYNAMIC', 'TOLERANCE', 'v3', 'HAND']);
