import chai from "chai";
const assert = chai.assert;

import { blake256 } from "@noble/hashes/blake1";
import buildPedersenHash from "../src/pedersen_hash.js";

function buff2hex(buff) {
    function i2hex(i) {
      return ('0' + i.toString(16)).slice(-2);
    }
    return Array.from(buff).map(i2hex).join('');
}

describe("Pedersen Hash test", function () {
    let pedersen;

    before(async () => {
        pedersen = await buildPedersenHash("bn128");
    });

    it("Should check multihash reference 2", async () => {
        const msg = (new TextEncoder()).encode("Hello");

        const res2 = pedersen.hash(msg);
        // console.log(buff2hex(res2));
        assert.equal(buff2hex(res2),  "0e90d7d613ab8b5ea7f4f8bc537db6bb0fa2e5e97bbac1c1f609ef9e6a35fd8b");
    });
});

describe("Pedersen Hash test bls12381", function () {
    let pedersen;
    let jubjub;
    let F;
    this.timeout(100000);

    // The hash from its definition: every segment of 200 bits is a scalar made of windows
    // of 4 bits (3 bits of magnitude and 1 of sign) that multiplies the base of the segment.
    function refHash(pedersen, msg) {
        const jubjub = pedersen.babyJub;
        const F = jubjub.F;
        const bits = [];
        for (const b of msg) for (let i=0; i<8; i++) bits.push((b >> i) & 1);
        while (bits.length % 4) bits.push(0);

        let acc = [F.zero, F.one];
        for (let s=0; s*200 < bits.length; s++) {
            const segment = bits.slice(s*200, (s+1)*200);
            let e = 0n;
            for (let w=0; w*4 < segment.length; w++) {
                const [b0, b1, b2, b3] = segment.slice(w*4, w*4 + 4);
                const v = BigInt(1 + b0 + 2*b1 + 4*b2) << BigInt(5*w);
                e = b3 ? e - v : e + v;
            }
            e = ((e % jubjub.subOrder) + jubjub.subOrder) % jubjub.subOrder;
            acc = jubjub.addPoint(acc, jubjub.mulPointEscalar(pedersen.getBasePoint("blake", s), e));
        }
        return acc;
    }

    before(async () => {
        pedersen = await buildPedersenHash("bls12381");
        jubjub = pedersen.babyJub;
        F = jubjub.F;
    });

    it("Should use JubJub", async () => {
        assert.equal(jubjub.curveName, "bls12381");
        assert.equal(jubjub.name, "jubjub");
    });

    it("Should the definition give the reference value of bn128", async () => {
        const pedersenBn128 = await buildPedersenHash("bn128");
        const msg = (new TextEncoder()).encode("Hello");

        const res = pedersenBn128.babyJub.packPoint(refHash(pedersenBn128, msg));
        assert.equal(buff2hex(res),  "0e90d7d613ab8b5ea7f4f8bc537db6bb0fa2e5e97bbac1c1f609ef9e6a35fd8b");
    });

    it("Should the bases be different points of order l", async () => {
        const seen = {};
        for (let i=0; i<10; i++) {
            const base = pedersen.getBasePoint("blake", i);
            assert(jubjub.inSubgroup(base));
            assert(!(F.isZero(base[0]) && F.eq(base[1], F.one)));
            const key = buff2hex(jubjub.packPoint(base));
            assert(!seen[key]);
            seen[key] = true;
        }
    });

    it("Should the hash be the packed sum of the bases by the scalars of the segments", async () => {
        const msgs = [
            (new TextEncoder()).encode("Hello"),
            new Uint8Array(25).fill(0xff),
            Uint8Array.from({length: 26}, (_, i) => i*7 + 3),
            Uint8Array.from({length: 64}, (_, i) => 255 - i*3),
            Uint8Array.from({length: 131}, (_, i) => i*i),
        ];
        for (const msg of msgs) {
            const res = pedersen.hash(msg);
            assert.equal(buff2hex(res), buff2hex(jubjub.packPoint(refHash(pedersen, msg))));
            assert(jubjub.inSubgroup(jubjub.unpackPoint(res)));
        }
    });

    // The value is the one given by this implementation: it only detects changes.
    it("Should not change the hash", async () => {
        const msg = (new TextEncoder()).encode("Hello");

        const res2 = pedersen.hash(msg);
        assert.equal(buff2hex(res2),  "67fe1d601960d0f9c5a683a249114d07996238d73d274b3fa91bd13d7ee2cd48");
    });
});

// The bases come from a hash of 256 bits: the 256th bit is the sign of x and the others are y.
// The field of bn128 has 254 bits, so the 255th bit can not be one and it is set to 0.
// The field of bls12381 has 255 bits, so the 255th bit is part of y and it is kept.
describe("Pedersen Hash 255th bit of the hash of the bases", function () {
    this.timeout(100000);

    // The hash of the first try of the base 3 has the 255th bit set, and in the two curves
    // it gives a point with the bit and without it.
    const idx = 3;
    const pad = (i) => String(i).padStart(32, "0");

    for (const [curveName, kept] of [["bn128", false], ["bls12381", true]]) {
        it("Should " + (kept ? "keep" : "set to 0") + " the bit in " + curveName, async () => {
            const pedersen = await buildPedersenHash(curveName);
            const babyJub = pedersen.babyJub;
            const F = babyJub.F;
            const eq = (P, Q) => F.eq(P[0], Q[0]) && F.eq(P[1], Q[1]);

            const h = blake256((new TextEncoder()).encode("PedersenGenerator_" + pad(idx) + "_" + pad(0)));
            assert.equal(h[31] & 0x40, 0x40);
            const hCleared = Uint8Array.from(h);
            hCleared[31] = hCleared[31] & 0xBF;

            const withBit = babyJub.unpackPoint(Uint8Array.from(h));
            const withoutBit = babyJub.unpackPoint(hCleared);
            assert(withBit != null);
            assert(withoutBit != null);

            const base = pedersen.getBasePoint("blake", idx);
            assert(eq(base, babyJub.mulPointEscalar(kept ? withBit : withoutBit, 8)));
            assert(!eq(base, babyJub.mulPointEscalar(kept ? withoutBit : withBit, 8)));

            // Only in bls12381 the y of the point that gives the base has the 255th bit
            assert.equal(F.toObject((kept ? withBit : withoutBit)[1]) >> 254n, kept ? 1n : 0n);
        });
    }
});

describe("Pedersen Hash with the two hashes of the bases", function () {
    this.timeout(100000);

    const msg = (new TextEncoder()).encode("Hello");

    for (const curveName of ["bn128", "bls12381"]) {
        it("Should not mix the bases of blake and blake2b in " + curveName, async () => {
            // An instance for each hash
            const blake = buff2hex((await buildPedersenHash(curveName)).hash(msg));
            const blake2b = buff2hex((await buildPedersenHash(curveName)).hash(msg, {baseHash: "blake2b"}));
            assert.notEqual(blake, blake2b);

            // The two hashes in the same instance
            const pedersen1 = await buildPedersenHash(curveName);
            assert.equal(buff2hex(pedersen1.hash(msg)), blake);
            assert.equal(buff2hex(pedersen1.hash(msg, {baseHash: "blake2b"})), blake2b);
            assert.equal(buff2hex(pedersen1.hash(msg)), blake);
            assert.equal(buff2hex(pedersen1.hash(msg, {baseHash: "blake"})), blake);

            const pedersen2 = await buildPedersenHash(curveName);
            assert.equal(buff2hex(pedersen2.hash(msg, {baseHash: "blake2b"})), blake2b);
            assert.equal(buff2hex(pedersen2.hash(msg)), blake);
            assert.equal(buff2hex(pedersen2.hash(msg, {baseHash: "blake2b"})), blake2b);
        });

        it("Should the bases of blake and blake2b be different points in " + curveName, async () => {
            const pedersen = await buildPedersenHash(curveName);
            const pedersenBlake = await buildPedersenHash(curveName);
            const pedersenBlake2b = await buildPedersenHash(curveName);
            const babyJub = pedersen.babyJub;
            const pack = (P) => buff2hex(babyJub.packPoint(P));

            for (let i=0; i<3; i++) {
                const base1 = pedersen.getBasePoint("blake", i);
                const base2 = pedersen.getBasePoint("blake2b", i);
                assert(babyJub.inSubgroup(base1));
                assert(babyJub.inSubgroup(base2));
                assert.notEqual(pack(base1), pack(base2));

                // The second time they come from the cache
                assert.equal(pack(pedersen.getBasePoint("blake", i)), pack(base1));
                assert.equal(pack(pedersen.getBasePoint("blake2b", i)), pack(base2));

                assert.equal(pack(pedersenBlake.getBasePoint("blake", i)), pack(base1));
                assert.equal(pack(pedersenBlake2b.getBasePoint("blake2b", i)), pack(base2));
            }
        });
    }

    // The values are the ones given by circomlibjs 0.1.7, where blake2b is BLAKE2b-256.
    it("Should check the reference values of blake2b in bn128", async () => {
        const pedersen = await buildPedersenHash("bn128");
        const F = pedersen.babyJub.F;

        assert.equal(buff2hex(pedersen.hash(msg, {baseHash: "blake2b"})), "3c7cf82bfd80544097617f3ff5ad2968f787a75d54027ce48232b3678c8f0d2d");
        assert.equal(buff2hex(pedersen.hash(msg)), "0e90d7d613ab8b5ea7f4f8bc537db6bb0fa2e5e97bbac1c1f609ef9e6a35fd8b");

        // Two segments
        const msg2 = Uint8Array.from({length: 64}, (_, i) => 255 - i*3);
        assert.equal(buff2hex(pedersen.hash(msg2, {baseHash: "blake2b"})), "2a814bb18e2778fe94921273fb9627077bbdab0371a37ddb28150ea9feb7dca7");

        const bases = [
            [
                "15443407011399423600959702124815608496667093551626186842115235891432863418544",
                "11656004957176297027163811208985633114886831515221351193770017667035358598930"
            ],
            [
                "12770009229309922112948677514059745096664850979052537804156849360163141023868",
                "2938581062843812969569260268999973409724128035655412951248537766896465473494"
            ]
        ];
        for (let i=0; i<bases.length; i++) {
            const base = pedersen.getBasePoint("blake2b", i);
            assert.equal(F.toString(base[0]), bases[i][0]);
            assert.equal(F.toString(base[1]), bases[i][1]);
        }
    });
});
