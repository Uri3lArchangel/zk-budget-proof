import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const run = (program, ...args) => execFileSync(`./node_modules/.bin/${program}`, args, { stdio: 'inherit' });
const buildDir = 'build'; // Dedicated scratch directory for this lab only.
rmSync(buildDir, { recursive: true, force: true });
mkdirSync(buildDir);
run('circom2', 'budget.circom', '-l', 'node_modules', '--r1cs', '--wasm', '--sym', '-o', buildDir);
run('snarkjs', 'r1cs', 'info', 'build/budget.r1cs');
run('snarkjs', 'powersoftau', 'new', 'bn128', '10', 'build/initial.ptau');
run('snarkjs', 'powersoftau', 'contribute', 'build/initial.ptau', 'build/contributed.ptau',
    '--name=Disposable local demo', `-e=${randomBytes(32).toString('hex')}`);
run('snarkjs', 'powersoftau', 'prepare', 'phase2', 'build/contributed.ptau', 'build/phase2.ptau');
run('snarkjs', 'groth16', 'setup', 'build/budget.r1cs', 'build/phase2.ptau', 'build/initial.zkey');
run('snarkjs', 'zkey', 'contribute', 'build/initial.zkey', 'build/budget.zkey',
    '--name=Disposable local demo', `-e=${randomBytes(32).toString('hex')}`);
run('snarkjs', 'zkey', 'export', 'verificationkey', 'build/budget.zkey', 'build/verification_key.json');
for (const file of ['initial.ptau', 'contributed.ptau', 'phase2.ptau', 'initial.zkey']) rmSync(`build/${file}`);
