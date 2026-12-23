import chai from "chai";
import {createCode, generateABI} from "../src/poseidon_gencontract.js";
import { buildPoseidon } from "../src/poseidon_wasm.js";
import pkg from 'hardhat';
const { ethers } = pkg;

const assert = chai.assert;
const log = (msg) => { if (process.env.MOCHA_VERBOSE) console.log(msg); };

const NOT_IN_FIELD = "Some input not in the field";

async function assertRevertsNotInField(promise) {
    try {
        await promise;
    } catch (err) {
        const data = err.data ?? err.info?.error?.data;
        if (typeof data === "string" && data.startsWith("0x08c379a0")) {
            const [reason] = ethers.AbiCoder.defaultAbiCoder()
                .decode(["string"], "0x" + data.slice(10));
            assert.equal(reason, NOT_IN_FIELD);
        } else {
            assert.include(err.message, NOT_IN_FIELD);
        }
        return;
    }
    assert.fail("Expected the call to revert");
}

describe("Poseidon Smart contract test", function () {
    let testrpc;
    let web3;
    let poseidon1;
    let poseidon2;
    let poseidon3;
    let poseidon4;
    let poseidon5;
    let poseidon6;
    let poseidon;
    let account;
    this.timeout(100000);

    before(async () => {
        [account] = await ethers.getSigners();
        poseidon = await buildPoseidon("bn128");
    });

    it("Should deploy the contract", async () => {
        const C1Code = createCode(1, "bn128");
        const C1 = new ethers.ContractFactory(
            generateABI(1),
            C1Code,
            account
        );
        const C2Code = createCode(2, "bn128");
        const C2 = new ethers.ContractFactory(
            generateABI(2),
            C2Code,
            account
        );
        const C3Code = createCode(3, "bn128");
        const C3 = new ethers.ContractFactory(
            generateABI(3),
            C3Code,
            account
        );
        const C4Code = createCode(4, "bn128");
        const C4 = new ethers.ContractFactory(
            generateABI(4),
            C4Code,
            account
        );
        const C5Code = createCode(5, "bn128");
        const C5 = new ethers.ContractFactory(
            generateABI(5),
            C5Code,
            account
        );
        const C6Code = createCode(6, "bn128");
        const C6 = new ethers.ContractFactory(
            generateABI(6),
            C6Code,
            account
        );

        poseidon1 = await C1.deploy();
        poseidon2 = await C2.deploy();
        poseidon3 = await C3.deploy();
        poseidon4 = await C4.deploy();
        poseidon5 = await C5.deploy();
        poseidon6 = await C6.deploy();

        // Check the code hashes match the expected values
        const C1CodeHash = ethers.keccak256(C1Code);
        const C2CodeHash = ethers.keccak256(C2Code);
        const C3CodeHash = ethers.keccak256(C3Code);
        const C4CodeHash = ethers.keccak256(C4Code);
        const C5CodeHash = ethers.keccak256(C5Code);
        const C6CodeHash = ethers.keccak256(C6Code);
        assert.equal(
            C1CodeHash,
            "0x4a2cc2d2ce3da4b8c2ae30accaf025d2af8945683872f5028ac4ba12b5316c9e"
        );
        assert.equal(
            C2CodeHash,
            "0x1b056f28e22ad765259941681581085be1a9422625b22110466bae47a80ffe1f"
        );
        assert.equal(
            C3CodeHash,
            "0x3b0e5a52917ff2cedc650c4aadb3870a5a50ef526313b97a35d975c7f6b2c1bf"
        );
        assert.equal(
            C4CodeHash,
            "0x78b654b6ea6e3d1832170e2abfa52cb3fecc5dae0f5b90a07774f14886d404fa"
        );
        assert.equal(
            C5CodeHash,
            "0x8a406c472ae4e6eb77e306e3813152ed121ce398c577346ab27e0eaa8e6e65db"
        );
        assert.equal(
            C6CodeHash,
            "0x8cdd187461a9f343fe805dcaf0ed881a229718b3ebca442eb1d4c344a8004701"
        );
    });

    it("Should calculate the poseidon correctly t=2", async () => {
        const res = await poseidon1["poseidon(uint256[1])"]([1]);
        const res2 = poseidon([1]);
        assert.equal(res.toString(), poseidon.F.toString(res2));
    });

    it("Should calculate the poseidon correctly t=3", async () => {
        const res = await poseidon2["poseidon(uint256[2])"]([1, 2]);
        const res2 = poseidon([1, 2]);
        assert.equal(res.toString(), poseidon.F.toString(res2));
    });

    it("Should calculate the poseidon correctly t=4", async () => {
        const res = await poseidon3["poseidon(uint256[3])"]([1, 2, 0]);
        const res2 = poseidon([1, 2, 0]);
        assert.equal(res.toString(), poseidon.F.toString(res2));
    });

    it("Should calculate the poseidon correctly t=5", async () => {
        const res = await poseidon4["poseidon(uint256[4])"]([1, 2, 0, 0]);
        const res2 = poseidon([1, 2, 0, 0]);
        assert.equal(res.toString(), poseidon.F.toString(res2));
    });

    it("Should calculate the poseidon correctly t=6", async () => {
        const res = await poseidon5["poseidon(uint256[5])"]([1, 2, 0, 0, 0]);
        const res2 = poseidon([1, 2, 0, 0, 0]);
        assert.equal(res.toString(), poseidon.F.toString(res2));
    });

    it("Should calculate the poseidon correctly t=7", async () => {
        const res = await poseidon6["poseidon(uint256[6])"]([1, 2, 0, 0, 0, 0]);
        const res2 = poseidon([1, 2, 0, 0, 0, 0]);
        assert.equal(res.toString(), poseidon.F.toString(res2));
    });

    it("Should accept inputs equal to q-1", async () => {
        const r = poseidon.F.p;
        const inp = [r - 1n, r - 1n];
        const res = await poseidon2["poseidon(uint256[2])"](inp);
        assert.equal(res.toString(), poseidon.F.toString(poseidon(inp)));
    });

    it("Should revert if any input is not in the field", async () => {
        const r = poseidon.F.p;
        const outOfField = [r, r + 1n, 2n ** 256n - 1n];

        for (const v of outOfField) {
            await assertRevertsNotInField(poseidon1["poseidon(uint256[1])"]([v]));
            await assertRevertsNotInField(poseidon2["poseidon(uint256[2])"]([v, 1]));
            await assertRevertsNotInField(poseidon2["poseidon(uint256[2])"]([1, v]));
            await assertRevertsNotInField(poseidon6["poseidon(uint256[6])"]([1, 2, 3, 4, 5, v]));
            await assertRevertsNotInField(
                poseidon1["poseidon(bytes32[1])"]([ethers.toBeHex(v, 32)])
            );
        }
    });

});


describe("Poseidon Smart contract test bls12381", function () {
    const contracts = [];
    let poseidon;
    let account;
    this.timeout(100000);

    before(async () => {
        [account] = await ethers.getSigners();
        poseidon = await buildPoseidon("bls12381");
    });

    it("Should deploy the contract", async () => {
        for (let nInputs = 1; nInputs <= 6; nInputs++) {
            const C = new ethers.ContractFactory(
                generateABI(nInputs),
                createCode(nInputs, "bls12381"),
                account
            );
            contracts[nInputs] = await C.deploy();
        }
    });

    for (let nInputs = 1; nInputs <= 6; nInputs++) {
        it("Should calculate the poseidon correctly t=" + (nInputs + 1), async () => {
            const r = poseidon.F.p;
            const inputs = [
                [1n, 2n, 0n, 0n, 0n, 0n].slice(0, nInputs),
                [r - 1n, r - 2n, r - 3n, r - 4n, r - 5n, r - 6n].slice(0, nInputs),
            ];
            for (const inp of inputs) {
                const res = await contracts[nInputs][`poseidon(uint256[${nInputs}])`](inp);
                const res2 = poseidon(inp);
                assert.equal(res.toString(), poseidon.F.toString(res2));
            }
        });
    }

    it("Should revert if any input is not in the field", async () => {
        const r = poseidon.F.p;
        for (const v of [r, r + 1n, 2n ** 256n - 1n]) {
            await assertRevertsNotInField(contracts[1]["poseidon(uint256[1])"]([v]));
            await assertRevertsNotInField(contracts[3]["poseidon(uint256[3])"]([1, v, 3]));
        }
    });

    it("Should calculate the test vector of the reference implementation", async () => {
        // poseidonperm_x5_255_3
        const res = await contracts[2]["poseidon(uint256[2])"]([1, 2]);
        assert.equal("0x" + res.toString(16), "0x28ce19420fc246a05553ad1e8c98f5c9d67166be2c18e9e4cb4b4e317dd2a78a");
        // poseidonperm_x5_255_5
        const res2 = await contracts[4]["poseidon(uint256[4])"]([1, 2, 3, 4]);
        assert.equal("0x" + res2.toString(16), "0x2a918b9c9f9bd7bb509331c81e297b5707f6fc7393dcee1b13901a0b22202e18");
    });
});
