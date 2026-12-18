import buildMimc7 from "./mimc7.js";

if (process.argv.length < 3) {
    console.log("Usage: node mimc7_print_iv.js curve");
    console.log("curve is bls12381 (recommended) or bn128");
    process.exit(1);
}

async function run() {
    const mimc7 = await buildMimc7(process.argv[2]);

    console.log("IV: "+mimc7.getIV().toString());
}

run().then(()=> {
    process.exit(0);
}, (err) => {
    console.log(err.stack);
    console.log(err.message);
    process.exit(1);
});


