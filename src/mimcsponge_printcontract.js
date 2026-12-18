import {createCode} from "./mimcsponge_gencontract.js";

if (process.argv.length < 3) {
    console.log("Usage: node mimcsponge_printcontract.js curve [nRounds]");
    console.log("curve is bls12381 (recommended) or bn128");
    process.exit(1);
}

const SEED = "mimcsponge";

const curveName = process.argv[2];

let nRounds;
if (typeof process.argv[3] != "undefined") {
    nRounds = parseInt(process.argv[3]);
} else {
    nRounds = 220;
}

console.log(createCode(SEED, nRounds, curveName));

