import buildPedersenHash from "./pedersen_hash.js";

if (process.argv.length < 3) {
    console.log("Usage: node pedersen_printbases.js curve [nBases] [baseHash]");
    console.log("curve is bls12381 (recommended) or bn128");
    process.exit(1);
}

async function run() {
    const pedersenHash = await buildPedersenHash(process.argv[2]);

    let nBases;
    if (typeof process.argv[3] != "undefined") {
        nBases = parseInt(process.argv[3]);
    } else {
        nBases = 5;
    }

    let baseHash;
    if (typeof process.argv[4] != "undefined") {
        baseHash = process.argv[4];
    } else {
        baseHash = "blake";
    }

    for (let i=0; i < nBases; i++) {
        const p = pedersenHash.getBasePoint(baseHash, i);
        console.log(`[${pedersenHash.babyJub.F.toString(p[0])},${pedersenHash.babyJub.F.toString(p[1])}]`);
    }


}

run().then(()=> {
    process.exit(0);
}, (err) => {
    console.log(err.stack);
    console.log(err.message);
    process.exit(1);
});

