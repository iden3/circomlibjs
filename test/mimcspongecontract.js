import chai from "chai";
import {createCode, abi} from "../src/mimcsponge_gencontract.js";
import pkg from 'hardhat';
const { ethers } = pkg;

import buildMimcSponge from "../src/mimcsponge.js";


const assert = chai.assert;
const log = (msg) => { if (process.env.MOCHA_VERBOSE) console.log(msg); };

const SEED = "mimcsponge";

describe("MiMC Sponge Smart contract test", () => {
    let mimc;
    let mimcJS;
    let account;

    before(async () => {
        [account] = await ethers.getSigners();
        mimcJS = await buildMimcSponge("bn128");
    });

    it("Should deploy the contract", async () => {

        const code = createCode(SEED, 220, "bn128");
        const C = new ethers.ContractFactory(
            abi,
            code,
            account
          );

        mimc = await C.deploy();

        const codeHash = ethers.keccak256(code);
        assert.equal(
            codeHash,
            "0x08d93c30978b3338cd0c82d76edbda569d4dc71a56de48598bb8ba763669fe30"
        );
    });

    it("Should calculate the mimc correctly", async () => {

        const res = await mimc["MiMCSponge"](1,2, 3);

        // console.log("Cir: " + bigInt(res.toString(16)).toString(16));

        const res2 = mimcJS.hash(1,2, 3);
        // console.log("Ref: " + bigInt(res2).toString(16));

        assert.equal(res.xL.toString(), mimcJS.F.toString(res2.xL));
        assert.equal(res.xR.toString(), mimcJS.F.toString(res2.xR));

    });
});


describe("MiMC Sponge Smart contract test bls12381", () => {
    let mimc;
    let mimcJS;
    let account;

    before(async () => {
        [account] = await ethers.getSigners();
        mimcJS = await buildMimcSponge("bls12381");
    });

    it("Should deploy the contract", async () => {
        const code = createCode(SEED, 220, "bls12381");
        const C = new ethers.ContractFactory(
            abi,
            code,
            account
          );

        mimc = await C.deploy();
    });

    it("Should calculate the mimc correctly", async () => {
        const r = mimcJS.F.p;
        const inputs = [
            [1n, 2n, 3n],
            [0n, 0n, 0n],
            [r - 1n, r - 2n, r - 3n],
        ];
        for (const [xL, xR, k] of inputs) {
            const res = await mimc["MiMCSponge"](xL, xR, k);
            const res2 = mimcJS.hash(xL, xR, k);
            assert.equal(res.xL.toString(), mimcJS.F.toString(res2.xL));
            assert.equal(res.xR.toString(), mimcJS.F.toString(res2.xR));
        }
    });
});
