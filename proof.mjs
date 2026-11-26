import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { buildPoseidon } from 'circomlibjs';
import { groth16 } from 'snarkjs';

export const FIELD = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
export const MAX = 2n ** 32n - 1n;
export const DOMAIN = 0x42554447455401n;
let poseidon;

export function decimal(value, max, label) {
    if (typeof value !== 'string' || value.length > max.toString().length ||
        !/^(0|[1-9][0-9]*)$/.test(value) || BigInt(value) > max) {
        throw new Error(`${label} must be a canonical unsigned decimal string in [0, ${max}]`);
    }
    return value;
}

export async function commit(amount, nonce) {
    poseidon ??= await buildPoseidon();
    return poseidon.F.toString(poseidon([DOMAIN, BigInt(amount), BigInt(nonce)]));
}

export async function makeProof(amount, budget) {
    decimal(amount, MAX, 'amount');
    decimal(budget, MAX, 'budget');
    const nonce = BigInt('0x' + randomBytes(16).toString('hex')).toString();
    const commitment = await commit(amount, nonce);
    const result = await groth16.fullProve({ amount, budget, nonce, commitment },
        'build/budget_js/budget.wasm', 'build/budget.zkey', undefined, undefined, { singleThread: true });
    if (JSON.stringify(result.publicSignals) !== JSON.stringify([budget, commitment])) {
        throw new Error('Unexpected circuit public signal order');
    }
    return { budget, commitment, proof: result.proof };
}

export async function verifyProof({ budget, commitment, proof }) {
    decimal(budget, MAX, 'budget');
    decimal(commitment, FIELD - 1n, 'commitment');
    if (proof?.protocol !== 'groth16' || proof?.curve !== 'bn128') return false;
    const key = JSON.parse(await readFile('build/verification_key.json', 'utf8'));
    return groth16.verify(key, [budget, commitment], proof);
}
