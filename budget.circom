pragma circom 2.1.8;

include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "circomlib/circuits/poseidon.circom";

// Public statement: commitment binds an unsigned amount <= this budget.
template BudgetProof() {
    signal input budget;
    signal input commitment;
    signal input amount;
    signal input nonce;

    component amountBits = Num2Bits(32);
    amountBits.in <== amount;
    component budgetBits = Num2Bits(32);
    budgetBits.in <== budget;
    component nonceBits = Num2Bits(128);
    nonceBits.in <== nonce;

    // circomlib's construction compares using a 33-bit intermediate.
    component comparison = LessEqThan(32);
    comparison.in[0] <== amount;
    comparison.in[1] <== budget;
    comparison.out === 1;

    component digest = Poseidon(3);
    digest.inputs[0] <== 0x42554447455401; // ASCII BUDGET + version byte 0x01
    digest.inputs[1] <== amount;
    digest.inputs[2] <== nonce;
    digest.out === commitment;
}

component main {public [budget, commitment]} = BudgetProof();
