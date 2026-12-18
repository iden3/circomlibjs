import chai from "chai";
import buildBabyjub from "../src/babyjub.js";

const assert = chai.assert;

// JubJub is the twisted Edwards curve
//      -x^2 + y^2 = 1 + d*x^2*y^2     d = -(10240/10241)
// over the scalar field of BLS12-381. It has 8*l points, l prime.

const r = 0x73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001n;
const l = 0x0e7db4ea6533afa906673b0101343b00a6682093ccc81082d0970e5ed6f72cb7n;

// Reference implementation with BigInt. It does not use the library.
const mod = (a) => ((a % r) + r) % r;
function pow(b, e) {
    let res = 1n;
    b = mod(b);
    while (e > 0n) {
        if (e & 1n) res = res * b % r;
        b = b * b % r;
        e >>= 1n;
    }
    return res;
}
const inv = (a) => pow(a, r - 2n);
const d = mod(-10240n * inv(10241n));

function refAdd(P, Q) {
    const [x1, y1] = P;
    const [x2, y2] = Q;
    const t = mod(d * x1 % r * x2 % r * y1 % r * y2);
    return [
        mod((x1 * y2 + y1 * x2) % r * inv(mod(1n + t))),
        mod((y1 * y2 + x1 * x2) % r * inv(mod(1n - t)))
    ];
}

function refMul(P, e) {
    let res = [0n, 1n];
    let base = P;
    while (e > 0n) {
        if (e & 1n) res = refAdd(res, base);
        base = refAdd(base, base);
        e >>= 1n;
    }
    return res;
}

function buff2hex(buff) {
    return Array.from(buff).map((i) => ("0" + i.toString(16)).slice(-2)).join("");
}

const SCALARS = [
    0n,
    1n,
    2n,
    8n,
    l - 1n,
    l,
    l + 1n,
    8n * l - 1n,
    0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdefn,
    0x5fedcba9876543210fedcba9876543210fedcba9876543210fedcba987654321n,
    r - 1n
];

describe("JubJub js test (bls12381)", function () {
    let jubjub;
    let F;
    this.timeout(100000);

    const toObj = (P) => [F.toObject(P[0]), F.toObject(P[1])];
    const fromObj = (P) => [F.e(P[0]), F.e(P[1])];
    const eq = (P, Q) => F.eq(P[0], Q[0]) && F.eq(P[1], Q[1]);
    const isZero = (P) => F.isZero(P[0]) && F.eq(P[1], F.one);

    before(async () => {
        jubjub = await buildBabyjub("bls12381");
        F = jubjub.F;
    });

    it("Should be defined over the scalar field of bls12381", () => {
        assert.equal(jubjub.curveName, "bls12381");
        assert.equal(jubjub.name, "jubjub");
        assert.equal(jubjub.p, r);
        assert.equal(F.p, r);
    });

    it("Should have the parameters of JubJub", () => {
        assert(F.eq(jubjub.A, F.neg(F.one)));
        assert(F.eq(F.mul(jubjub.D, F.e(10241)), F.neg(F.e(10240))));
        assert.equal(F.toObject(jubjub.D), d);
        assert.equal(jubjub.subOrder, l);
        assert.equal(jubjub.order, 8n * l);
    });

    it("Should generator be in the curve and have order 8*l", () => {
        const G = jubjub.Generator;
        assert(jubjub.inCurve(G));
        assert(isZero(jubjub.mulPointEscalar(G, 8n * l)));
        // l is prime, so the order is 8*l if it does not divide 4*l and it does not divide 8
        assert(!isZero(jubjub.mulPointEscalar(G, 4n * l)));
        assert(!isZero(jubjub.mulPointEscalar(G, 8n)));
        assert(!jubjub.inSubgroup(G));
    });

    it("Should generator be the point of order 8*l with the smallest y", () => {
        assert.equal(F.toObject(jubjub.Generator[1]), 11n);
        for (let y = 0; y < 11; y++) {
            const buff = new Uint8Array(32);
            buff[0] = y;
            const P = jubjub.unpackPoint(buff);
            if (P == null) continue;
            assert(jubjub.inCurve(P));
            // P and -P have the same order
            assert(isZero(jubjub.mulPointEscalar(P, 4n * l)) || isZero(jubjub.mulPointEscalar(P, 8n)), "y=" + y);
        }
    });

    it("Should base be 8*generator", () => {
        let res;
        res = jubjub.addPoint(jubjub.Generator, jubjub.Generator);
        res = jubjub.addPoint(res, res);
        res = jubjub.addPoint(res, res);

        assert(eq(res, jubjub.Base8));
    });

    it("Should base have order l", () => {
        assert(jubjub.inCurve(jubjub.Base8));
        assert(!isZero(jubjub.Base8));
        assert(isZero(jubjub.mulPointEscalar(jubjub.Base8, l)));
        assert(jubjub.inSubgroup(jubjub.Base8));
    });

    it("Should add point (0,1) and (0,1)", () => {
        const p1 = [F.e(0), F.e(1)];
        const p2 = [F.e(0), F.e(1)];

        const out = jubjub.addPoint(p1, p2);
        assert(isZero(out));
    });

    it("Should add the neutral and the opposite", () => {
        const P = jubjub.mulPointEscalar(jubjub.Generator, 12345n);
        const O = [F.zero, F.one];
        assert(eq(jubjub.addPoint(P, O), P));
        assert(eq(jubjub.addPoint(O, P), P));
        assert(isZero(jubjub.addPoint(P, [F.neg(P[0]), P[1]])));
    });

    it("Should add as the reference implementation", () => {
        const G = toObj(jubjub.Generator);
        const points = [3n, 5n, 8n, l, 4n * l, 0xabcdef0123456789n].map((k) => refMul(G, k));
        for (let i = 0; i < points.length; i++) {
            assert(jubjub.inCurve(fromObj(points[i])));
            for (let j = 0; j < points.length; j++) {
                const out = jubjub.addPoint(fromObj(points[i]), fromObj(points[j]));
                assert.deepEqual(toObj(out), refAdd(points[i], points[j]), `${i} + ${j}`);
            }
        }
    });

    it("Should mulPointEscalar as the reference implementation", () => {
        for (const P of [jubjub.Generator, jubjub.Base8]) {
            for (const k of SCALARS) {
                const out = jubjub.mulPointEscalar(P, k);
                assert.deepEqual(toObj(out), refMul(toObj(P), k), "k=" + k.toString(16));
                assert(jubjub.inCurve(out));
            }
        }
    });

    it("Should inSubgroup be true only for the multiples of base", () => {
        for (const k of [1n, 2n, 7n, l - 1n]) {
            assert(jubjub.inSubgroup(jubjub.mulPointEscalar(jubjub.Base8, k)));
        }
        for (const k of [1n, 2n, 4n, 3n * l]) {
            assert(!jubjub.inSubgroup(jubjub.mulPointEscalar(jubjub.Generator, k)));
        }
        // Not in the curve
        assert(!jubjub.inCurve([F.e(1), F.e(2)]));
        assert(!jubjub.inSubgroup([F.e(1), F.e(2)]));
    });

    it("Should packPoint - unpackPoint", () => {
        for (const k of [1n, 2n, 3n, 0x1234567890abcdefn, l - 1n]) {
            const P = jubjub.mulPointEscalar(jubjub.Base8, k);
            const N = [F.neg(P[0]), P[1]];

            const bufP = jubjub.packPoint(P);
            const bufN = jubjub.packPoint(N);
            assert.equal(bufP.length, 32);

            // Same y, the sign of x is in the last bit
            assert.equal(bufP[31] ^ bufN[31], 0x80);
            assert.equal(buff2hex(bufP.slice(0, 31)), buff2hex(bufN.slice(0, 31)));

            assert(eq(jubjub.unpackPoint(bufP), P));
            assert(eq(jubjub.unpackPoint(bufN), N));
        }
    });

    it("Should not unpack a y that has no point in the curve", () => {
        let found = 0;
        for (let y = 2n; y < 60n; y++) {
            const y2 = y * y % r;
            const x2 = mod((1n - y2) * inv(mod(-1n - d * y2)));
            const isSquare = pow(x2, (r - 1n) / 2n) == 1n;

            const buff = new Uint8Array(32);
            buff[0] = Number(y);
            const P = jubjub.unpackPoint(buff);
            if (isSquare) {
                assert(P != null, "y=" + y);
                assert(jubjub.inCurve(P));
                assert.equal(F.toObject(P[1]), y);
            } else {
                assert(P == null, "y=" + y);
                found++;
            }
        }
        assert(found > 0);
    });
});
