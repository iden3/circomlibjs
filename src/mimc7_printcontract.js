import {createCode} from "./mimc7_gencontract.js";

if (process.argv.length < 3) {
    console.log("Usage: node mimc7_printcontract.js curve [nRounds]");
    console.log("curve is bls12381 (recommended) or bn128");
    process.exit(1);
}

const SEED = "mimc";

const curveName = process.argv[2];

let nRounds;
if (typeof process.argv[3] != "undefined") {
    nRounds = parseInt(process.argv[3]);
} else {
    nRounds = 91;
}

console.log(createCode(SEED, nRounds, curveName));

