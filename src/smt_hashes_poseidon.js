import { buildPoseidon } from "./poseidon_wasm.js";


export default async function getHashes(curveName) {
    const poseidon = await buildPoseidon(curveName);
    const F = poseidon.F;
    return {
        hash0: function (left, right) {
            return poseidon([left, right]);
        },
        hash1: function(key, value) {
            return poseidon([key, value, F.one]);
        },
        F: F
    }
}
