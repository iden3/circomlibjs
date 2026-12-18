import chai from "chai";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";
import { getCurveFromName } from "ffjavascript";

import { getCurveParams, normalizeCurveName } from "../src/curves.js";
import buildBabyjub from "../src/babyjub.js";
import buildEddsa from "../src/eddsa.js";
import buildMimc7 from "../src/mimc7.js";
import buildMimcSponge from "../src/mimcsponge.js";
import buildPedersenHash from "../src/pedersen_hash.js";
import buildPoseidonOpt from "../src/poseidon_opt.js";
import buildPoseidonReference from "../src/poseidon_reference.js";
import { buildPoseidon, buildPoseidonWasm } from "../src/poseidon_wasm.js";
import { buildSMT, newMemEmptyTrie } from "../src/smt.js";
import SMTMemDb from "../src/smt_memdb.js";
import { createCode as createCodeMimc7 } from "../src/mimc7_gencontract.js";
import { createCode as createCodeMimcSponge } from "../src/mimcsponge_gencontract.js";
import { createCode as createCodePoseidon } from "../src/poseidon_gencontract.js";

const assert = chai.assert;

const R = {
    bn128: 21888242871839275222246405745257275088548364400416034343698204186575808495617n,
    bls12381: 52435875175126190479447740508185965837690552500527637822603658699938581184513n
};

const NOT_SUPPORTED = /Curve not supported/;
const NOT_SPECIFIED = /circomlibjs: the curve is not specified\. Pass "bls12381" \(recommended\) or "bn128" \(not considered safe anymore\)\./;

async function assertRejects(promise, expected) {
    let rejected = false;
    try {
        await promise;
    } catch (err) {
        rejected = true;
        assert.match(err.message, expected || NOT_SUPPORTED);
    }
    assert(rejected, "it should not accept the curve");
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// Runs a module in a new node, where no warning has been given yet.
function runNode(script, nodeArgs) {
    const env = { ...process.env };
    delete env.NODE_OPTIONS;
    delete env.NODE_NO_WARNINGS;
    const res = spawnSync(process.execPath, [...(nodeArgs || []), "--input-type=module", "-e", script], {
        cwd: ROOT,
        env: env,
        encoding: "utf8",
        timeout: 120000
    });
    assert.equal(res.status, 0, res.stderr);
    return res;
}

function buff2hex(buff) {
    return Array.from(buff).map((i) => ("0" + i.toString(16)).slice(-2)).join("");
}

describe("Curve selection", function () {
    this.timeout(100000);

    it("Should normalize the names of the curves", () => {
        for (const name of ["bn128", "BN128", "bn254", "BN-254", "alt_bn128"]) {
            assert.equal(normalizeCurveName(name), "bn128");
        }
        for (const name of ["bls12381", "BLS12381", "BLS12-381", "bls12_381"]) {
            assert.equal(normalizeCurveName(name), "bls12381");
        }
        for (const name of ["", "bls12377", "secp256k1", "jubjub", 12381, {}]) {
            assert.throws(() => normalizeCurveName(name), /Curve not supported/);
        }
    });

    it("Should give the order of the scalar field", () => {
        assert.equal(BigInt(getCurveParams("bn128").r), R.bn128);
        assert.equal(BigInt(getCurveParams("bls12381").r), R.bls12381);
        assert.equal(getCurveParams("bn128").jub.name, "babyjub");
        assert.equal(getCurveParams("bls12381").jub.name, "jubjub");
    });

    it("Should not let the parameters be modified", () => {
        const params = getCurveParams("bls12381");
        params.r = "0x01";
        params.jub.A = "5";
        params.jub.Base8[0] = "0";
        const params2 = getCurveParams("bls12381");
        assert.equal(BigInt(params2.r), R.bls12381);
        assert.equal(params2.jub.A, "-1");
        assert.notEqual(params2.jub.Base8[0], "0");
    });

    it("Should not have a default curve", async () => {
        for (const args of [[], [undefined], [null]]) {
            await assertRejects(buildBabyjub(...args), NOT_SPECIFIED);
            await assertRejects(buildMimc7(...args), NOT_SPECIFIED);
            await assertRejects(buildMimcSponge(...args), NOT_SPECIFIED);
            await assertRejects(buildPedersenHash(...args), NOT_SPECIFIED);
            await assertRejects(buildPoseidon(...args), NOT_SPECIFIED);
            await assertRejects(buildPoseidonOpt(...args), NOT_SPECIFIED);
            await assertRejects(buildPoseidonReference(...args), NOT_SPECIFIED);
            await assertRejects(buildEddsa(...args), NOT_SPECIFIED);
            await assertRejects(newMemEmptyTrie(...args), NOT_SPECIFIED);
            await assertRejects(buildSMT(null, null, ...args), NOT_SPECIFIED);
            assert.throws(() => createCodeMimc7("mimc", 91, ...args), NOT_SPECIFIED);
            assert.throws(() => createCodeMimcSponge("mimcsponge", 220, ...args), NOT_SPECIFIED);
            assert.throws(() => createCodePoseidon(2, ...args), NOT_SPECIFIED);
            assert.throws(() => getCurveParams(...args), NOT_SPECIFIED);
            assert.throws(() => normalizeCurveName(...args), NOT_SPECIFIED);
        }
    });

    it("Should the aliases of a curve give the same results", async () => {
        const msg = (new TextEncoder()).encode("Hello");

        const poseidon = [await buildPoseidon("bn128"), await buildPoseidon("BN254"), await buildPoseidon("alt_bn128")];
        assert(poseidon[0].F.eq(poseidon[0]([1, 2]), poseidon[1]([1, 2])));
        assert(poseidon[0].F.eq(poseidon[0]([1, 2]), poseidon[2]([1, 2])));

        const poseidon2 = [await buildPoseidon("bls12381"), await buildPoseidon("BLS12-381")];
        assert(poseidon2[0].F.eq(poseidon2[0]([1, 2]), poseidon2[1]([1, 2])));

        const mimc7 = [await buildMimc7("bn128"), await buildMimc7("BN254")];
        assert(mimc7[0].F.eq(mimc7[0].multiHash([1, 2]), mimc7[1].multiHash([1, 2])));

        const mimcSponge = [await buildMimcSponge("bn128"), await buildMimcSponge("BN254")];
        assert(mimcSponge[0].F.eq(mimcSponge[0].multiHash([1, 2]), mimcSponge[1].multiHash([1, 2])));

        const pedersen = [await buildPedersenHash("bls12381"), await buildPedersenHash("BLS12_381")];
        assert.equal(buff2hex(pedersen[0].hash(msg)), buff2hex(pedersen[1].hash(msg)));

        assert.equal(createCodeMimc7("mimc", 91, "BN254"), createCodeMimc7("mimc", 91, "bn128"));
        assert.equal(createCodeMimcSponge("mimcsponge", 220, "BN254"), createCodeMimcSponge("mimcsponge", 220, "bn128"));
        assert.equal(createCodePoseidon(2, "BLS12-381"), createCodePoseidon(2, "bls12381"));
    });

    it("Should the results depend on the curve", async () => {
        const msg = (new TextEncoder()).encode("Hello");
        const str = (h, v) => h.F.toString(v);

        const poseidon = [await buildPoseidon("bn128"), await buildPoseidon("bls12381")];
        assert.notEqual(str(poseidon[0], poseidon[0]([1, 2])), str(poseidon[1], poseidon[1]([1, 2])));

        const mimc7 = [await buildMimc7("bn128"), await buildMimc7("bls12381")];
        assert.notEqual(str(mimc7[0], mimc7[0].multiHash([1, 2])), str(mimc7[1], mimc7[1].multiHash([1, 2])));

        const mimcSponge = [await buildMimcSponge("bn128"), await buildMimcSponge("bls12381")];
        assert.notEqual(str(mimcSponge[0], mimcSponge[0].multiHash([1, 2])), str(mimcSponge[1], mimcSponge[1].multiHash([1, 2])));

        const pedersen = [await buildPedersenHash("bn128"), await buildPedersenHash("bls12381")];
        assert.notEqual(buff2hex(pedersen[0].hash(msg)), buff2hex(pedersen[1].hash(msg)));

        assert.notEqual(createCodeMimc7("mimc", 91, "bn128"), createCodeMimc7("mimc", 91, "bls12381"));
        assert.notEqual(createCodeMimcSponge("mimcsponge", 220, "bn128"), createCodeMimcSponge("mimcsponge", 220, "bls12381"));
        assert.notEqual(createCodePoseidon(2, "bn128"), createCodePoseidon(2, "bls12381"));
    });

    for (const curveName of ["bn128", "bls12381"]) {
        it("Should build every component over the scalar field of " + curveName, async () => {
            const r = R[curveName];

            assert.equal((await buildBabyjub(curveName)).F.p, r);
            assert.equal((await buildMimc7(curveName)).F.p, r);
            assert.equal((await buildMimcSponge(curveName)).F.p, r);
            assert.equal((await buildPedersenHash(curveName)).babyJub.F.p, r);
            assert.equal((await buildPoseidon(curveName)).F.p, r);
            assert.equal((await buildPoseidonOpt(curveName)).F.p, r);
            assert.equal((await buildPoseidonReference(curveName)).F.p, r);

            const eddsa = await buildEddsa(curveName);
            assert.equal(eddsa.F.p, r);
            assert.equal(eddsa.babyJub.F.p, r);
            assert.equal(eddsa.babyJub.curveName, curveName);
            assert.equal(eddsa.pedersenHash.babyJub.F.p, r);
            assert.equal(eddsa.pedersenHash.babyJub.curveName, curveName);
            assert.equal(eddsa.mimc7.F.p, r);
            assert.equal(eddsa.mimcSponge.F.p, r);
            assert.equal(eddsa.poseidon.F.p, r);

            const tree = await newMemEmptyTrie(curveName);
            assert.equal(tree.F.p, r);
            const tree2 = await buildSMT(new SMTMemDb(tree.F), tree.F.zero, curveName);
            assert.equal(tree2.F.p, r);
            // -1 is the last element of the field
            assert.equal(tree2.F.toObject(tree2.hash0(tree.F.e(-1), tree.F.e(1))), tree.F.toObject(tree.hash0(tree.F.e(r - 1n), tree.F.e(1))));
        });
    }

    it("Should reject the curves that are not supported", async () => {
        const name = "bls12377";
        await assertRejects(buildBabyjub(name));
        await assertRejects(buildMimc7(name));
        await assertRejects(buildMimcSponge(name));
        await assertRejects(buildPedersenHash(name));
        await assertRejects(buildPoseidon(name));
        await assertRejects(buildPoseidonOpt(name));
        await assertRejects(buildPoseidonReference(name));
        await assertRejects(buildEddsa(name));
        await assertRejects(newMemEmptyTrie(name));
        await assertRejects(buildSMT(null, null, name));
        assert.throws(() => createCodeMimc7("mimc", 91, name), /Curve not supported/);
        assert.throws(() => createCodeMimcSponge("mimcsponge", 220, name), /Curve not supported/);
        assert.throws(() => createCodePoseidon(2, name), /Curve not supported/);
    });
});

describe("Warning of bn128", function () {
    this.timeout(400000);

    const TEXT = 'circomlibjs: bn128 (BN254) is not considered safe anymore. Use "bls12381" instead.';
    const WARNING = "[CIRCOMLIBJS_BN128] SecurityWarning: " + TEXT;

    // Everything that a program can use, over one curve
    const useAll = (curveName, alias) => `
        import { buildEddsa, buildPoseidon, getCurveParams, poseidonContract, mimc7Contract, newMemEmptyTrie } from "./main.js";
        const eddsa = await buildEddsa("${curveName}");
        const poseidon = await buildPoseidon("${alias}");
        await newMemEmptyTrie("${curveName}");
        getCurveParams("${curveName}");
        poseidonContract.createCode(2, "${curveName}");
        mimc7Contract.createCode("mimc", 91, "${alias}");
        console.log(poseidon.F.toString(poseidon([1, 2])));
    `;

    // The lines of the standard error, without the hint that node adds to the first warning
    const stderrLines = (res) => res.stderr.split("\n").filter((l) => (l != "") && !l.startsWith("(Use `node --trace-warnings"));

    async function hash12(curveName) {
        const poseidon = await buildPoseidon(curveName);
        return poseidon.F.toString(poseidon([1, 2]));
    }

    it("Should warn once when bn128 is used", async () => {
        const res = runNode(useAll("bn128", "BN254"));
        const lines = stderrLines(res);
        assert.equal(lines.length, 1, res.stderr);
        assert(lines[0].endsWith(WARNING), lines[0]);
        assert.equal(res.stdout.trim(), await hash12("bn128"));
    });

    it("Should warn when the only use of bn128 is a contract or the parameters", () => {
        for (const use of [
            'poseidonContract.createCode(2, "bn128");',
            'mimc7Contract.createCode("mimc", 91, "bn128");',
            'mimcSpongecontract.createCode("mimcsponge", 220, "bn128");',
            'getCurveParams("alt_bn128");'
        ]) {
            const res = runNode('import { poseidonContract, mimc7Contract, mimcSpongecontract, getCurveParams } from "./main.js";\n' + use);
            const lines = stderrLines(res);
            assert.equal(lines.length, 1, use + "\n" + res.stderr);
            assert(lines[0].endsWith(WARNING), lines[0]);
        }
    });

    it("Should not warn when bls12381 is used", async () => {
        const res = runNode(useAll("bls12381", "BLS12-381"));
        assert.equal(res.stderr, "");
        assert.equal(res.stdout.trim(), await hash12("bls12381"));
    });

    it("Should not warn when the names of the curves are normalized", () => {
        const res = runNode('import { normalizeCurveName } from "./main.js";\nconsole.log(normalizeCurveName("BN254"));');
        assert.equal(res.stderr, "");
        assert.equal(res.stdout.trim(), "bn128");
    });

    it("Should the warning be silenced by its code", async function () {
        if (!process.allowedNodeEnvironmentFlags.has("--disable-warning")) this.skip();
        const res = runNode(useAll("bn128", "BN254"), ["--disable-warning=CIRCOMLIBJS_BN128"]);
        assert.equal(res.stderr, "");
        assert.equal(res.stdout.trim(), await hash12("bn128"));
    });

    it("Should warn in the console where there are no process warnings", () => {
        const res = runNode(`
            process.emitWarning = undefined;
            const calls = [];
            console.warn = (...args) => { calls.push(args); };
            const { buildEddsa, getCurveParams, poseidonContract } = await import("./main.js");
            await buildEddsa("bls12381");
            const before = calls.length;
            await buildEddsa("bn128");
            getCurveParams("bn128");
            poseidonContract.createCode(2, "bn128");
            console.log(JSON.stringify({before, calls}));
        `);
        assert.equal(res.stderr, "");
        assert.deepEqual(JSON.parse(res.stdout), {before: 0, calls: [[TEXT]]});
    });
});

describe("Poseidon wasm plugin", function () {
    this.timeout(100000);

    for (const curveName of ["bn128", "bls12381"]) {
        it("Should take the curve of its module in " + curveName, async () => {
            // ffjavascript calls the plugin with the module as its only parameter
            const curve = await getCurveFromName(curveName, true, buildPoseidonWasm);
            const F = curve.Fr;
            assert.equal(F.p, R[curveName]);

            const pState = curve.tm.alloc(32);
            const pIn = curve.tm.alloc(32*2);
            const pOut = curve.tm.alloc(32);
            curve.tm.setBuff(pState, F.zero);
            curve.tm.setBuff(pIn, F.e(1));
            curve.tm.setBuff(pIn + 32, F.e(2));
            curve.tm.instance.exports.poseidon(pState, pIn, 2, pOut, 1);
            const res = curve.tm.getBuff(pOut, 32);

            const poseidon = await buildPoseidon(curveName);
            assert.equal(F.toString(res), poseidon.F.toString(poseidon([1, 2])));
        });
    }

    it("Should reject a curve that is not the one of the module", async () => {
        await assertRejects(
            getCurveFromName("bls12381", true, (module) => buildPoseidonWasm(module, "bn128")),
            /the module is of the curve bls12381, not of bn128/
        );
        await assertRejects(
            getCurveFromName("bn128", true, (module) => buildPoseidonWasm(module, "BLS12-381")),
            /the module is of the curve bn128, not of bls12381/
        );
        await assertRejects(getCurveFromName("bn128", true, (module) => buildPoseidonWasm(module, "bls12377")), NOT_SUPPORTED);
        assert.throws(() => buildPoseidonWasm({modules: {}}), /the module is not of a supported curve/);
        assert.throws(() => buildPoseidonWasm({modules: {}}, "bls12381"), /the module is not of a supported curve/);

        // The curve can be given when it is the one of the module
        const curve = await getCurveFromName("bls12381", true, (module) => buildPoseidonWasm(module, "BLS12-381"));
        assert.equal(curve.Fr.p, R.bls12381);
    });
});
