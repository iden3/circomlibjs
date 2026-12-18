import chai from "chai";
const assert = chai.assert;

import buildMimcSponge from "../src/mimcsponge.js";

describe("Mimc Sponge test", function () {
    let mimcSponge;

    before(async () => {
        mimcSponge = await buildMimcSponge("bn128");
    });

    it("Should check multihash reference 2", async () => {
        const res2 = mimcSponge.multiHash([1,2]);
        // console.log(mimcSponge.F.toString(res2,16));
        assert(mimcSponge.F.eq(mimcSponge.F.e("0x2bcea035a1251603f1ceaf73cd4ae89427c47075bb8e3a944039ff1e3d6d2a6f"), res2));
    });
    it("Should check multihash reference 4", async () => {
        const res2 = mimcSponge.multiHash([1,2,3,4]);
        // console.log(mimcSponge.F.toString(res2,16));
        assert(mimcSponge.F.eq(mimcSponge.F.e("0x3e86bdc4eac70bd601473c53d8233b145fe8fd8bf6ef25f0b217a1da305665c"), res2));
    });
});

// Reference implementation of MiMCSponge with BigInt. It does not use the library.
import {keccak_256} from "@noble/hashes/sha3";
import {bytesToHex} from "@noble/hashes/utils";

const R_BN128 = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const R_BLS12381 = 52435875175126190479447740508185965837690552500527637822603658699938581184513n;

function refMimcSponge(p) {
    const nRounds = 220;
    const cts = [0n];
    let c = keccak_256("mimcsponge");
    for (let i=1; i<nRounds; i++) {
        c = keccak_256(c);
        cts[i] = BigInt("0x" + bytesToHex(c)) % p;
    }
    cts[nRounds - 1] = 0n;
    function hash(xL, xR, k) {
        for (let i=0; i<nRounds; i++) {
            const t = (xL + k + cts[i]) % p;
            const t2 = t*t % p;
            const t5 = t2*t2 % p * t % p;
            if (i < nRounds - 1) {
                [xL, xR] = [(xR + t5) % p, xL];
            } else {
                xR = (xR + t5) % p;
            }
        }
        return {xL, xR};
    }
    function multiHash(arr, key, numOutputs) {
        key = key || 0n;
        let R = 0n;
        let C = 0n;
        for (const a of arr) {
            R = (R + a) % p;
            ({xL: R, xR: C} = hash(R, C, key));
        }
        const outputs = [R];
        for (let i=1; i<(numOutputs || 1); i++) {
            ({xL: R, xR: C} = hash(R, C, key));
            outputs.push(R);
        }
        return outputs;
    }
    return {hash, multiHash, cts};
}

describe("Mimc Sponge test bls12381", function () {
    let mimcSponge;
    this.timeout(1000000);

    before(async () => {
        mimcSponge = await buildMimcSponge("bls12381");
    });

    it("Should the reference implementation give the reference values of bn128", async () => {
        const ref = refMimcSponge(R_BN128);
        assert.equal(ref.multiHash([1n,2n])[0], 0x2bcea035a1251603f1ceaf73cd4ae89427c47075bb8e3a944039ff1e3d6d2a6fn);
        assert.equal(ref.multiHash([1n,2n,3n,4n])[0], 0x3e86bdc4eac70bd601473c53d8233b145fe8fd8bf6ef25f0b217a1da305665cn);
    });

    it("Should work in the scalar field of bls12381", async () => {
        assert.equal(mimcSponge.F.p, R_BLS12381);
    });

    it("Should check the constants", async () => {
        const ref = refMimcSponge(R_BLS12381);
        assert.equal(mimcSponge.cts.length, 220);
        for (let i=0; i<220; i++) {
            assert.equal(mimcSponge.F.toObject(mimcSponge.cts[i]), ref.cts[i]);
        }
    });

    it("Should check hash with the reference implementation", async () => {
        const F = mimcSponge.F;
        const ref = refMimcSponge(R_BLS12381);
        for (const [xL, xR, k] of [[1n, 2n, 3n], [0n, 0n, 0n], [R_BLS12381 - 1n, 5n, 7n], [R_BN128, R_BN128 + 1n, R_BN128 + 2n]]) {
            const res = mimcSponge.hash(xL, xR, k);
            const res2 = ref.hash(xL, xR, k);
            assert.equal(F.toObject(res.xL), res2.xL);
            assert.equal(F.toObject(res.xR), res2.xR);
        }
    });

    it("Should check multihash with the reference implementation", async () => {
        const F = mimcSponge.F;
        const ref = refMimcSponge(R_BLS12381);
        assert.equal(F.toObject(mimcSponge.multiHash([1,2])), ref.multiHash([1n,2n])[0]);
        assert.equal(F.toObject(mimcSponge.multiHash([1,2,3,4])), ref.multiHash([1n,2n,3n,4n])[0]);

        const res = mimcSponge.multiHash([1,2,3,4], 9, 3);
        const res2 = ref.multiHash([1n,2n,3n,4n], 9n, 3);
        assert.equal(res.length, 3);
        for (let i=0; i<3; i++) assert.equal(F.toObject(res[i]), res2[i]);
    });
});

import buildMimc7 from "../src/mimc7.js";

describe("Mimc Sponge IV", function () {
    this.timeout(1000000);

    for (const [curveName, r] of [["bn128", R_BN128], ["bls12381", R_BLS12381]]) {
        it("Should calculate the IV in " + curveName, async () => {
            const mimcSponge = await buildMimcSponge(curveName);
            assert.equal(mimcSponge.F.p, r);

            // keccak256(seed + "_iv") reduced modulo the field
            const refIV = (seed) => BigInt("0x" + bytesToHex(keccak_256(seed + "_iv"))) % r;

            const iv = mimcSponge.getIV();
            assert.equal(iv, refIV("mimcsponge"));
            assert(iv >= 0n);
            assert(iv < r);

            assert.equal(mimcSponge.getIV("x"), refIV("x"));
            assert.notEqual(mimcSponge.getIV("x"), iv);

            // It is the same calculation of MiMC7
            const mimc7 = await buildMimc7(curveName);
            assert.equal(mimcSponge.getIV("mimc"), mimc7.getIV());
            assert.equal(mimcSponge.getIV("x"), mimc7.getIV("x"));
        });
    }
});
