import { execFileSync } from 'node:child_process';
const production = process.env.VERCEL_ENV === 'production';
execFileSync(process.execPath, ['scripts/build-data.mjs', ...(production ? ['--production'] : [])], { stdio:'inherit' });
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc','--noEmit'], { stdio:'inherit' });
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js','build'], { stdio:'inherit' });
