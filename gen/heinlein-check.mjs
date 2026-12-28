// Checks a plan the planner posts, in a fresh process, so edits to the shape rules or the ride code they import
// apply without a server restart. Reads { body, file } on stdin and prints { error } or { text }.

import { readFileSync } from 'node:fs';
import { planError, planText } from './heinlein-shape.mjs';

const { body, file } = JSON.parse(readFileSync(0, 'utf8'));
const error = planError(body, JSON.parse(readFileSync(file, 'utf8')));
process.stdout.write(JSON.stringify(error ? { error } : { text: planText(body) }));
