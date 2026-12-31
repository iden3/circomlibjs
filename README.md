#circomlibjs

`circomlibjs` is a Javascript library that provides programs to compute the witness of several circuits of `circomlib`.
This library is used to make tests of circomlib circuits.

In the `src` directory the package includes these programs.

In the `test` directory includes its own tests and.

In the `tools` directory includes programs to precompute some needed parameters.

You can install `circomlibjs` with the following command:

```text
npm install -g circomlibjs
```

## Curves

The library works over the scalar field of `bls12381` or of `bn128`. There is no default curve: every builder
and every contract generator takes the name of the curve as its last parameter, and throws if it is missing.

```js
import { buildPoseidon, buildEddsa, buildBabyjub, newMemEmptyTrie, poseidonContract } from "circomlibjs";

const poseidon = await buildPoseidon("bls12381");
const jubjub = await buildBabyjub("bls12381");             // JubJub
const eddsa = await buildEddsa("bls12381");                // EdDSA over JubJub
const tree = await newMemEmptyTrie("bls12381");
const code = poseidonContract.createCode(2, "bls12381");

await buildPoseidon();                                     // Error: the curve is not specified
```

### bn128 is not considered safe anymore

Use `bls12381`. `bn128` (BN254) can still be selected and gives the same results as before, but the library
warns the first time it is used:

```text
(node:1234) [CIRCOMLIBJS_BN128] SecurityWarning: circomlibjs: bn128 (BN254) is not considered safe anymore. Use "bls12381" instead.
```

The warning is given once per process. In node it is a process warning: `node --disable-warning=CIRCOMLIBJS_BN128`
silences it, and `NODE_NO_WARNINGS=1` silences all the warnings. In a browser it is written with `console.warn`.

In the previous versions `bn128` was the default. The code written for them must now name the curve:

```js
const poseidon = await buildPoseidon("bn128");             // before: buildPoseidon()
```

### Parameters

This is what the name of the curve selects:

|                | `bn128`                                       | `bls12381`                                        |
| -------------- | --------------------------------------------- | ------------------------------------------------- |
| Field          | `0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001` | `0x73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001` |
| Embedded curve | Baby Jubjub `168700*x^2 + y^2 = 1 + 168696*x^2*y^2` | JubJub `-x^2 + y^2 = 1 - (10240/10241)*x^2*y^2` |
| Subgroup order | `2736030358979909402780800718157159386076813972158567259200215660948447373041` | `6554484396890773809930967563523245729705921265872317281365359162392183254199` |
| Poseidon       | constants of `src/poseidon_constants.js`      | constants of `src/poseidon_constants_bls12381.js` |
| MiMC7, MiMCSponge | constants reduced modulo the field         | the same constants reduced modulo the field       |
| Pedersen hash  | bases in Baby Jubjub                          | bases in JubJub, derived in the same way but keeping the 255th bit of the hash |

`buildBabyjub("bls12381")` returns JubJub with the same interface as Baby Jubjub. Its `Generator` is the point
of order `8*l` with `y = 11` and `Base8 = 8*Generator`. All the parameters are in `src/curves.js`.

The Poseidon constants of `bls12381` are generated with `tools/poseidon_generate_constants.js`, a port of the
[reference script](https://extgit.iaik.tugraz.at/krypto/hadeshash/-/blob/master/code/generate_parameters_grain.sage)
used for `bn128`, with the same number of rounds. They give the test vectors `poseidonperm_x5_255_3` and
`poseidonperm_x5_255_5` of the reference implementation.

```text
node tools/poseidon_generate_constants.js bls12381
node tools/poseidon_optimize_constants.js bls12381
```

The points are packed the same way in the two curves: the `y` coordinate and, in the last bit, if `x` is greater
than `(p-1)/2`. This is not the encoding of the points of JubJub that Zcash uses.

The bases of the Pedersen hash are points unpacked from a hash of 256 bits. The field of `bn128` has 254 bits, so
the 255th bit of the hash is set to 0. The field of `bls12381` has 255 bits, so there the bit is part of `y` and
it is kept.

The circuits must be compiled for the same curve and with the same parameters. These programs print the ones that
are written in the circuits:

```text
node src/pedersen_printbases.js bls12381 10 blake
node src/mimc7_printconstants.js bls12381
node src/mimcsponge_printconstants.js bls12381
```

In all these programs the curve is the first argument and it is required.
