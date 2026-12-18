import chai from "chai";
const assert = chai.assert;

import buildMimc7 from "../src/mimc7.js";

describe("Mimc7 test", function () {
    let mimc7;
    this.timeout(1000000);

    before(async () => {
        mimc7 = await buildMimc7("bn128");
    });

    it("Should check multihash reference 2", async () => {
        const res2 = mimc7.multiHash([1,2]);
        assert(mimc7.F.eq(mimc7.F.e("0xb91ebbd35d7448ecc13e75a7ceb1ce5bbe428090acfae0da2c3867a874ce6ea"), res2));
    });
    it("Should check multihash reference 4", async () => {
        const res2 = mimc7.multiHash([1,2,3,4]);
        assert(mimc7.F.eq(mimc7.F.e("0x19ce9298d9e8ada63b2fb30c938d25cc9116aca2795f8b90fd9530687b4ad075"), res2));
    });
});

// Reference implementation of MiMC7 with BigInt. It does not use the library.
import {keccak_256} from "@noble/hashes/sha3";
import {bytesToHex} from "@noble/hashes/utils";

const R_BN128 = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const R_BLS12381 = 52435875175126190479447740508185965837690552500527637822603658699938581184513n;

function refMimc7(p) {
    const nRounds = 91;
    const cts = [0n];
    let c = keccak_256("mimc");
    for (let i=1; i<nRounds; i++) {
        c = keccak_256(c);
        cts[i] = BigInt("0x" + bytesToHex(c)) % p;
    }
    function hash(x, k) {
        let r;
        for (let i=0; i<nRounds; i++) {
            const t = (i==0) ? (x + k) % p : (r + k + cts[i]) % p;
            const t2 = t*t % p;
            r = t2*t2 % p * t2 % p * t % p;
        }
        return (r + k) % p;
    }
    function multiHash(arr, key) {
        let r = key || 0n;
        for (const a of arr) r = (r + a + hash(a, r)) % p;
        return r;
    }
    return {hash, multiHash, cts};
}

describe("Mimc7 test bls12381", function () {
    let mimc7;
    this.timeout(1000000);

    before(async () => {
        mimc7 = await buildMimc7("bls12381");
    });

    it("Should the reference implementation give the reference values of bn128", async () => {
        const ref = refMimc7(R_BN128);
        assert.equal(ref.multiHash([1n,2n]), 0xb91ebbd35d7448ecc13e75a7ceb1ce5bbe428090acfae0da2c3867a874ce6ean);
        assert.equal(ref.multiHash([1n,2n,3n,4n]), 0x19ce9298d9e8ada63b2fb30c938d25cc9116aca2795f8b90fd9530687b4ad075n);
    });

    it("Should work in the scalar field of bls12381", async () => {
        assert.equal(mimc7.F.p, R_BLS12381);
        // x^7 is a permutation
        assert((R_BLS12381 - 1n) % 7n != 0n);
    });

    it("Should check the constants", async () => {
        const ref = refMimc7(R_BLS12381);
        assert.equal(mimc7.cts.length, 91);
        for (let i=0; i<91; i++) {
            assert.equal(mimc7.F.toObject(mimc7.cts[i]), ref.cts[i]);
        }
    });

    it("Should check hash with the reference implementation", async () => {
        const ref = refMimc7(R_BLS12381);
        for (const [x, k] of [[1n, 2n], [0n, 0n], [R_BLS12381 - 1n, 5n], [R_BN128, R_BN128 + 1n]]) {
            assert.equal(mimc7.F.toObject(mimc7.hash(x, k)), ref.hash(x, k));
        }
    });

    it("Should check multihash with the reference implementation", async () => {
        const ref = refMimc7(R_BLS12381);
        assert.equal(mimc7.F.toObject(mimc7.multiHash([1,2])), ref.multiHash([1n,2n]));
        assert.equal(mimc7.F.toObject(mimc7.multiHash([1,2,3,4])), ref.multiHash([1n,2n,3n,4n]));
        assert.equal(mimc7.F.toObject(mimc7.multiHash([1,2,3,4], 9)), ref.multiHash([1n,2n,3n,4n], 9n));
    });
});
