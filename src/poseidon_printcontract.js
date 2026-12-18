import {createCode} from "./poseidon_gencontract.js";

if (process.argv.length != 4) {
    console.log("Usage: node poseidon_printcontract.js curve numberOfInputs");
    console.log("curve is bls12381 (recommended) or bn128");
    process.exit(1);
}

const curveName = process.argv[2];
const nInputs = Number(process.argv[3]);

console.log(nInputs);

console.log(createCode(nInputs, curveName));

