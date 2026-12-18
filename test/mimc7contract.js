import chai from "chai";
import {createCode, abi} from "../src/mimc7_gencontract.js";
import pkg from 'hardhat';
const { ethers } = pkg;

import buildMimc7 from "../src/mimc7.js";


const assert = chai.assert;
const log = (msg) => { if (process.env.MOCHA_VERBOSE) console.log(msg); };

const SEED = "mimc";

describe("MiMC Smart contract test", function () {
    let mimc;
    let mimcJS;
    let account;
    this.timeout(100000);

    before(async () => {
        [account] = await ethers.getSigners();
        mimcJS = await buildMimc7("bn128");
    });

    it("Should deploy the contract", async () => {

        const code = createCode(SEED, 91, "bn128");
        const C = new ethers.ContractFactory(
            abi,
            code,
            account
          );

        mimc = await C.deploy();

        const codeHash = ethers.keccak256(code);
        assert.equal(
            codeHash,
            "0xd0b844e2fa96af5b59f8ec7c7a060936d7cfbe11ad3b2f1629333d164c2b3ab4"
        );

    });

    it("Should calculate the mimc correctly", async () => {

        const res = await mimc["MiMCpe7"](1,2);

        // console.log("Cir: " + bigInt(res.toString(16)).toString(16));

        const res2 = mimcJS.hash(1,2);
        // console.log("Ref: " + bigInt(res2).toString(16));

        assert.equal(res.toString(), mimcJS.F.toString(res2));

    });

});


describe("MiMC Smart contract test bls12381", function () {
    let mimc;
    let mimcJS;
    let account;
    this.timeout(100000);

    before(async () => {
        [account] = await ethers.getSigners();
        mimcJS = await buildMimc7("bls12381");
    });

    it("Should deploy the contract", async () => {
        const code = createCode(SEED, 91, "bls12381");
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
            [1n, 2n],
            [0n, 0n],
            [r - 1n, r - 2n],
            // Greater than the field
            [r + 5n, (1n << 256n) - 1n],
        ];
        for (const [x, k] of inputs) {
            const res = await mimc["MiMCpe7"](x, k);
            const res2 = mimcJS.hash(x, k);
            assert.equal(res.toString(), mimcJS.F.toString(res2));
        }
    });

});
