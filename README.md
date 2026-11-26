# ZK Budget Proof

An executable Circom/SnarkJS lab: prove knowledge of a private unsigned amount at or below a public budget, without revealing the amount or the private nonce. The proof also binds the amount to a public commitment. This is a portfolio prototype, not an audited protocol.

## Statement

The public signals are ordered **[budget, commitment]**. The private witness is **[amount, nonce]**. The circuit enforces:

- `amount` and `budget` each fit in 32 bits; `nonce` fits in 128 bits.
- `amount <= budget` using a bounded comparator with a 33-bit intermediate. Explicit range checks on both operands stop field representatives such as `p - 1` from being mistaken for signed negatives or wrapping the comparison.
- `commitment = Poseidon(0x42554447455401, amount, nonce)` using circomlib over the BN254 scalar field. The tag encodes ASCII BUDGET and version byte 1. The CLI generates a fresh 128-bit nonce with the operating system CSPRNG for each proof; the circuit cannot demonstrate that anyone's nonce is secret or random.

This is a statement about a value, not a guarantee that it represents a real expense or an authenticated balance. Verifiers must know which budget and commitment they intend to validate. Replaying a valid proof of the same statement is possible: there is no identity, expiry, or nullifier. A repeated commitment is linkable; the public budget may itself leak information (a budget of zero fixes the amount exactly).

## Run locally

Node.js 22 or newer, npm, and a POSIX shell for the example commands. Run from the repository root.

```sh
npm ci --ignore-scripts
npm run setup
npm test
# Use only synthetic amounts with this demo.
printf '%s' '{"amount":"42","budget":"100"}' | node cli.mjs prove > build/sample.json
COMMITMENT=$(node --input-type=commonjs -p "require('./build/sample.json').commitment")
node cli.mjs verify build/sample.json 100 "$COMMITMENT"
```

The smoke example reads the commitment from its own proof to keep the command self-contained. In a real workflow it would come from a previously registered value or a trusted statement channel. The published file contains the proof, budget, and commitment. The CLI accepts decimal strings to avoid JSON number rounding and never outputs the witness. It generates the nonce in memory and does not save or return it; this demo CLI does not support opening an old commitment or proving it against another budget.

Tests generate real Groth16 proofs and check equality, zero, near-maximum values, mutated public inputs, mismatched opening, over-budget rejection, amount/budget/nonce bounds, canonical decimal encodings, and CLI rejection of an unexpected budget.

## Trust and operational boundaries

**Never deploy this setup or distribute its keys as trusted.** Setup overwrites the local `build/` directory and creates a disposable single-machine Powers of Tau and circuit-specific Groth16 contribution. A party able to recover setup secrets may forge proofs; deleting intermediate files does not establish secure erasure. Production requires an independently verified multi-party ceremony, pinned verification key, review of the circuit and every integration, and an application-level statement and replay policy. Fresh runs produce different artifacts, so previously generated proofs do not verify with the replacement key.
