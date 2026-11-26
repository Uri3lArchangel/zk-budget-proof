import { readFile } from 'node:fs/promises';
import { writeSync } from 'node:fs';
import { makeProof, verifyProof } from './proof.mjs';

try {
    const [action, path, budget, commitment] = process.argv.slice(2);
    if (process.argv.length === 3 && action === 'prove') {
        const chunks = [];
        for await (const chunk of process.stdin) chunks.push(chunk);
        const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        writeSync(1, JSON.stringify(await makeProof(input.amount, input.budget), null, 2) + '\n');
    } else if (process.argv.length === 6 && action === 'verify') {
        const envelope = JSON.parse(await readFile(path, 'utf8'));
        // Trust expected statement values supplied by the verifier, not the proof file.
        const valid = budget === envelope.budget && commitment === envelope.commitment &&
            await verifyProof({ budget, commitment, proof: envelope.proof });
        writeSync(1, valid ? 'VALID\n' : 'INVALID\n');
        process.exitCode = valid ? 0 : 1;
    } else {
        throw new Error('Usage: node cli.mjs prove < input.json | node cli.mjs verify public.json BUDGET COMMITMENT');
    }
} catch (err) {
    writeSync(2, err.message + '\n');
    process.exitCode = 1;
}
// snarkjs can preserve a global ffjavascript worker pool after verification.
process.exit(process.exitCode ?? 0);
