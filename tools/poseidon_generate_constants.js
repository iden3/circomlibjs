// Generates the Poseidon round constants (C) and MDS matrices (M) for t = 2..17.
//
//      node tools/poseidon_generate_constants.js curve [outDir]
//
// curve is bls12381 or bn128, outDir is src by default.
//
// This is a port to javascript of the reference script
// https://extgit.iaik.tugraz.at/krypto/hadeshash/-/blob/master/code/generate_parameters_grain.sage
// for a prime field and the x^5 s-box, that is, of
//
//      sage generate_parameters_grain.sage 1 0 <n> <t> <R_F> <R_P> <prime>
//
// The reference script runs three checks on the MDS matrix (algorithm_1, algorithm_2 and
// algorithm_3) and takes the next matrix of the sequence when one of them fails. They are
// ported in algorithm1, algorithm2 and algorithm3 below. See the comments there.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getCurveParams } from "../src/curves.js";

const N_ROUNDS_F = 8;
const N_ROUNDS_P = [56, 57, 56, 60, 60, 63, 64, 63, 60, 66, 60, 65, 70, 60, 64, 68];

const FILE_NAMES = {
    bn128: "poseidon_constants",
    bls12381: "poseidon_constants_bls12381"
};

class Grain {
    constructor(n, t, nRoundsF, nRoundsP) {
        const bits = (v, len) => v.toString(2).padStart(len, "0");
        // field (1 = prime field), s-box (0 = x^alpha), n, t, R_F, R_P and 30 ones
        const init = bits(1, 2) + bits(0, 4) + bits(n, 12) + bits(t, 12) + bits(nRoundsF, 10) + bits(nRoundsP, 10) + "1".repeat(30);
        this.state = Array.from(init, (b) => Number(b));
        for (let i=0; i<160; i++) this.update();
    }

    update() {
        const s = this.state;
        const b = s[62] ^ s[51] ^ s[38] ^ s[23] ^ s[13] ^ s[0];
        s.shift();
        s.push(b);
        return b;
    }

    nextBit() {
        let b = this.update();
        while (b == 0) {
            this.update();
            b = this.update();
        }
        return this.update();
    }

    // Most significant bit first
    randomBits(n) {
        let r = 0n;
        for (let i=0; i<n; i++) r = (r << 1n) | BigInt(this.nextBit());
        return r;
    }
}

function inverse(a, p) {
    let [r0, r1] = [p, a % p];
    let [t0, t1] = [0n, 1n];
    while (r1 != 0n) {
        const q = r0 / r1;
        [r0, r1] = [r1, r0 - q*r1];
        [t0, t1] = [t1, t0 - q*t1];
    }
    if (r0 != 1n) throw new Error("Not invertible");
    return ((t0 % p) + p) % p;
}

function generateConstants(grain, n, t, nRoundsF, nRoundsP, p) {
    const res = [];
    for (let i=0; i<(nRoundsF + nRoundsP)*t; i++) {
        let c = grain.randomBits(n);
        while (c >= p) c = grain.randomBits(n);
        res.push(c);
    }
    return res;
}

// ---- Linear algebra in F_p. A matrix is an array of rows of BigInt.

function matMul(A, B, p) {
    const res = [];
    for (let i=0; i<A.length; i++) {
        res[i] = [];
        for (let j=0; j<B[0].length; j++) {
            let acc = 0n;
            for (let k=0; k<B.length; k++) acc += A[i][k]*B[k][j];
            res[i][j] = acc % p;
        }
    }
    return res;
}

export function matVec(A, v, p) {
    return A.map((row) => row.reduce((acc, a, k) => acc + a*v[k], 0n) % p);
}

// Reduced row echelon form. Returns the rows that are not zero and the columns of their pivots.
function rowReduce(rows, p) {
    const A = rows.map((row) => row.slice());
    const nCols = A.length ? A[0].length : 0;
    const pivots = [];
    for (let c=0; (c<nCols)&&(pivots.length<A.length); c++) {
        const h = pivots.length;
        let i = h;
        while ((i<A.length)&&(A[i][c] == 0n)) i++;
        if (i == A.length) continue;
        [A[h], A[i]] = [A[i], A[h]];
        const invPivot = inverse(A[h][c], p);
        A[h] = A[h].map((a) => a*invPivot % p);
        for (let k=0; k<A.length; k++) {
            if ((k == h)||(A[k][c] == 0n)) continue;
            const f = A[k][c];
            A[k] = A[k].map((a, j) => (((a - f*A[h][j]) % p) + p) % p);
        }
        pivots.push(c);
    }
    return {rows: A.slice(0, pivots.length), pivots};
}

export function rank(rows, p) {
    return rowReduce(rows, p).pivots.length;
}

// Basis of the vectors v with A*v = 0
export function kernel(A, nCols, p) {
    const {rows, pivots} = rowReduce(A, p);
    const basis = [];
    for (let c=0; c<nCols; c++) {
        if (pivots.includes(c)) continue;
        const v = new Array(nCols).fill(0n);
        v[c] = 1n;
        for (let i=0; i<pivots.length; i++) v[pivots[i]] = (p - rows[i][c]) % p;
        basis.push(v);
    }
    return basis;
}

// powers[k] = M^k for k = 0..n
export function matPowers(M, n, p) {
    const t = M.length;
    const powers = [M.map((row, i) => row.map((a, j) => (i == j) ? 1n : 0n))];
    for (let k=1; k<=n; k++) powers.push(matMul(powers[k-1], M, p));
    return powers;
}

// ---- Checks of the matrix. They are the ones of the reference script for one s-box in the
// partial rounds (s = 1). M must be invertible, as every Cauchy matrix is.

// algorithm_1: there is no subspace trail of the partial rounds without active s-boxes.
//
// For i = 1..t-1 the reference takes S, the vectors whose first element is zero and stays
// zero the next i-1 rounds, and rejects the matrix if
//   1. M^i is a multiple of the identity,
//   2. M^i has an eigenvector in S with its eigenvalue in the field, or
//   3. M^j*S = S for some j = 1..i.
// The second condition is not computed here because it never changes the result. Such an
// eigenvector is in U, the largest subspace invariant by M of the vectors with the first
// element zero. If U is not zero, U is S for some i <= t-1 and the third condition rejects
// the matrix. If U is zero there is no such eigenvector.
export function algorithm1(M, p) {
    const t = M.length;
    if (rank(M, p) != t) throw new Error("The matrix is not invertible");
    const powers = matPowers(M, t, p);

    for (let i=1; i<=t-1; i++) {
        const N = powers[i];
        if (N.every((row, a) => row.every((v, b) => (a == b) ? (v == N[0][0]) : (v == 0n)))) return false;

        // S is the kernel of the first rows of M^0, .. , M^(i-1)
        const firstRows = [];
        for (let k=0; k<i; k++) firstRows.push(powers[k][0]);
        const S = kernel(firstRows, t, p);

        for (let j=1; j<=i; j++) {
            const MS = S.map((v) => matVec(powers[j], v, p));
            if (rank([...S, ...MS], p) == S.length) return false;
        }
    }
    return true;
}

// algorithm_2: the vectors M^k*e_0, k = 0..t-1, generate all the space. e_0 = (1, 0, .., 0)
export function algorithm2(M, p) {
    const t = M.length;
    const vectors = [M.map((row, i) => (i == 0) ? 1n : 0n)];
    for (let k=1; k<t; k++) vectors.push(matVec(M, vectors[k-1], p));
    return rank(vectors, p) == t;
}

// algorithm_3: algorithm_2 for M^2, .. , M^(4*t)
export function algorithm3(M, p) {
    const t = M.length;
    const powers = matPowers(M, 4*t, p);
    for (let r=2; r<=4*t; r++) {
        if (!algorithm2(powers[r], p)) return false;
    }
    return true;
}

export function isSecure(M, p) {
    return algorithm1(M, p) && algorithm2(M, p) && algorithm3(M, p);
}

// Cauchy matrix M[i][j] = 1/(x[i] + y[j])
function createMatrix(grain, n, t, p) {
    for (;;) {
        let rand;
        do {
            rand = [];
            for (let i=0; i<2*t; i++) rand.push(grain.randomBits(n) % p);
        } while (new Set(rand).size != rand.length);
        const xs = rand.slice(0, t);
        const ys = rand.slice(t);

        const M = [];
        let ok = true;
        for (let i=0; (i<t)&&ok; i++) {
            M[i] = [];
            for (let j=0; (j<t)&&ok; j++) {
                const s = (xs[i] + ys[j]) % p;
                if (s == 0n) {
                    ok = false;
                } else {
                    M[i][j] = inverse(s, p);
                }
            }
        }
        if (ok) return M;
    }
}

function generateMatrix(grain, n, t, p) {
    let M = createMatrix(grain, n, t, p);
    while (!isSecure(M, p)) M = createMatrix(grain, n, t, p);
    return M;
}

export function generate(curveName) {
    const p = BigInt(getCurveParams(curveName).r);
    const n = p.toString(2).length;

    const C = [];
    const M = [];
    for (let t=2; t<=N_ROUNDS_P.length+1; t++) {
        const nRoundsP = N_ROUNDS_P[t-2];
        const grain = new Grain(n, t, N_ROUNDS_F, nRoundsP);
        C.push(generateConstants(grain, n, t, N_ROUNDS_F, nRoundsP, p));
        M.push(generateMatrix(grain, n, t, p));
    }
    return {C, M};
}

// Same layout as src/poseidon_constants.json
function toJSON({C, M}) {
    const row = (r) => "[" + r.map((a) => "\"0x" + a.toString(16).padStart(64, "0") + "\"").join(", ") + "]";
    const lines = [];
    lines.push("{");
    lines.push("  \"C\": [");
    for (let i=0; i<C.length; i++) {
        lines.push("    " + row(C[i]) + ((i<C.length-1) ? "," : ""));
    }
    lines.push("  ],");
    lines.push("  \"M\": [");
    for (let i=0; i<M.length; i++) {
        lines.push("    [");
        for (let j=0; j<M[i].length; j++) {
            lines.push("      " + row(M[i][j]) + ((j<M[i].length-1) ? "," : ""));
        }
        lines.push("    ]" + ((i<M.length-1) ? "," : ""));
    }
    lines.push("  ]");
    lines.push("}");
    return lines;
}

function run() {
    if (process.argv.length < 3) {
        console.log("Usage: node tools/poseidon_generate_constants.js curve [outDir]");
        console.log("curve is bls12381 (recommended) or bn128");
        process.exit(1);
    }

    const name = getCurveParams(process.argv[2]).name;
    const outDir = process.argv[3] || "src";

    const lines = toJSON(generate(name));

    // The .js is the .json with every line after the first indented two more spaces. That
    // includes the empty one after the last newline, as in the committed bn128 file.
    const json = lines.join("\n") + "\n";
    fs.writeFileSync(path.join(outDir, FILE_NAMES[name] + ".json"), json, "utf8");
    fs.writeFileSync(path.join(outDir, FILE_NAMES[name] + ".js"), "export default " + json.split("\n").join("\n  "), "utf8");
}

// Only when it is called from the command line
if (process.argv[1] && (path.resolve(process.argv[1]) == fileURLToPath(import.meta.url))) {
    run();
}
