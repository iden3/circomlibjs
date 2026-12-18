import { getCurveFromName } from "ffjavascript";

// Everything in this library that depends on the curve of the proving system is selected
// from this table. `r` is the order of the scalar field, the field the circuits work in.
// `jub` is the twisted Edwards curve  A*x^2 + y^2 = 1 + D*x^2*y^2  defined over that field.
//
// There is no default curve: the name must always be given. bn128 is not considered safe
// anymore, it can still be selected but a warning is given. bls12381 is the recommended one.

const CURVES = {
    bn128: {
        name: "bn128",
        r: "0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001",
        // Baby Jubjub
        jub: {
            name: "babyjub",
            A: "168700",
            D: "168696",
            Generator: [
                "995203441582195749578291179787384436505546430278305826713579947235728471134",
                "5472060717959818805561601436314318772137091100104008585924551046643952123905"
            ],
            Base8: [
                "5299619240641551281634865583518297030282874472190772894086521144482721001553",
                "16950150798460657717958625567821834550301663161624707787222815936182638968203"
            ],
            order: "21888242871839275222246405745257275088614511777268538073601725287587578984328"
        }
    },
    bls12381: {
        name: "bls12381",
        r: "0x73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001",
        // JubJub:  -x^2 + y^2 = 1 - (10240/10241)*x^2*y^2
        jub: {
            name: "jubjub",
            A: "-1",
            D: "19257038036680949359750312669786877991949435402254120286184196891950884077233",
            // Point of order 8*l with the smallest y coordinate.
            Generator: [
                "0x62edcbb8bf3787c88b0f03ddd60a8187caf55d1b29bf81afe4b3d35df1a7adfe",
                "11"
            ],
            // 8*Generator, of prime order l
            Base8: [
                "28336281903124990867587793011069573392383982287722241916350956173377953689573",
                "39385640392217313770878525135509063452020585410343666726093009378539878503883"
            ],
            // 8*l,  l = 6554484396890773809930967563523245729705921265872317281365359162392183254199
            order: "52435875175126190479447740508185965837647370126978538250922873299137466033592"
        }
    }
};

const ALIASES = {
    BN128: "bn128",
    BN254: "bn128",
    ALTBN128: "bn128",
    BLS12381: "bls12381"
};

// Returns "bn128" or "bls12381". It does not warn.
export function normalizeCurveName(name) {
    if ((name === undefined) || (name === null)) {
        throw new Error("circomlibjs: the curve is not specified. Pass \"bls12381\" (recommended) or \"bn128\" (not considered safe anymore).");
    }
    if (typeof name == "string") {
        const key = name.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (Object.prototype.hasOwnProperty.call(ALIASES, key)) return ALIASES[key];
    }
    throw new Error(`Curve not supported: ${name}`);
}

const UNSAFE_CURVE_WARNING = "circomlibjs: bn128 (BN254) is not considered safe anymore. Use \"bls12381\" instead.";
const UNSAFE_CURVE_WARNING_CODE = "CIRCOMLIBJS_BN128";

let unsafeCurveWarned = false;

// Warns, once per process, when the curve is bn128. In node it is a process warning, that
// can be silenced with --disable-warning=CIRCOMLIBJS_BN128. Elsewhere it goes to the console.
// name is a normalized name.
function warnIfUnsafe(name) {
    if ((name != "bn128") || unsafeCurveWarned) return;
    unsafeCurveWarned = true;
    if ((typeof process != "undefined") && process && (typeof process.emitWarning == "function")) {
        process.emitWarning(UNSAFE_CURVE_WARNING, { type: "SecurityWarning", code: UNSAFE_CURVE_WARNING_CODE });
    } else if ((typeof console != "undefined") && (typeof console.warn == "function")) {
        console.warn(UNSAFE_CURVE_WARNING);
    }
}

// getCurveParams and buildCurve are the two functions that everything that works over a
// curve goes through. They require the name of the curve and warn when it is bn128.

export function getCurveParams(name) {
    name = normalizeCurveName(name);
    warnIfUnsafe(name);
    const c = CURVES[name];
    return {
        name: c.name,
        r: c.r,
        jub: {
            ...c.jub,
            Generator: [...c.jub.Generator],
            Base8: [...c.jub.Base8]
        }
    };
}

// New single threaded instance of the curve. Its Fr is the field used by all the builders.
export async function buildCurve(name, plugins) {
    name = normalizeCurveName(name);
    warnIfUnsafe(name);
    return await getCurveFromName(name, true, plugins);
}
