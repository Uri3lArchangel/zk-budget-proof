import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { groth16 } from 'snarkjs';
import { commit, FIELD, MAX, makeProof, verifyProof } from './proof.mjs';

const witness = (input) => groth16.fullProve(input, 'build/budget_js/budget.wasm',
    'build/budget.zkey', undefined, undefined, { singleThread: true });
const temp = mkdtempSync('build/assertions-');
try {
    const equal = await makeProof('42', '42');
    assert.equal(await verifyProof(equal), true, 'equal-to-budget proof');
    assert.equal(await verifyProof(await makeProof('0', '0')), true, 'zero boundary');
    assert.equal(await verifyProof(await makeProof((MAX - 1n).toString(), MAX.toString())), true, 'near maximum');
    assert.equal(await verifyProof({ ...equal, budget: '43' }), false, 'changed budget');
    assert.equal(await verifyProof({ ...equal, commitment: ((BigInt(equal.commitment) + 1n) % FIELD).toString() }), false,
        'changed commitment');
    assert.notEqual(await commit('42', '9'), await commit('42', '10'), 'nonce changes commitment');
    await assert.rejects(witness({ amount: '43', budget: '42', nonce: '9', commitment: await commit('43', '9') }), /Assert Failed/);
    await assert.rejects(witness({ amount: '42', budget: '42', nonce: '9', commitment: await commit('42', '10') }), /Assert Failed/);
    for (const [amount, budget, nonce] of [
        [(MAX + 1n).toString(), MAX.toString(), '9'],
        [(FIELD - 1n).toString(), '42', '9'],
        ['42', (MAX + 1n).toString(), '9'],
        ['42', '42', (2n ** 128n).toString()],
    ]) await assert.rejects(witness({ amount, budget, nonce, commitment: await commit(amount, nonce) }), /Assert Failed/);
    for (const bad of ['-1', '01', '1\n', 1, FIELD.toString()]) {
        await assert.rejects(makeProof(bad, '42'), /canonical unsigned decimal/);
    }
    const file = join(temp, 'sample.json');
    writeFileSync(file, JSON.stringify(equal));
    const invoke = (budget) => spawnSync(process.execPath, ['cli.mjs', 'verify', file, budget, equal.commitment],
        { encoding: 'utf8', timeout: 20000 });
    assert.match(invoke('42').stdout, /^VALID/);
    assert.match(invoke('43').stdout, /^INVALID/);
    console.log('PASS: valid, boundary, mutation, wrong nonce, underflow, overflow, canonical encoding, verifier CLI');
} finally {
    rmSync(temp, { recursive: true, force: true });
}
process.exit(0);
