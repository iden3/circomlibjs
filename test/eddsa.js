import chai from "chai";
import { Scalar } from "ffjavascript";

const assert = chai.assert;

import buildEddsa from "../src/eddsa.js";

const fromHexString = hexString =>
  new Uint8Array(hexString.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));

const toHexString = bytes =>
  bytes.reduce((str, byte) => str + byte.toString(16).padStart(2, '0'), '');


describe("EdDSA js test", function () {

    let eddsa;
    this.timeout(100000);

    before(async () => {
        eddsa = await buildEddsa("bn128");
    });


    it("Sign (using Pedersen) a single 10 bytes from 0 to 9", () => {
        const F = eddsa.babyJub.F;
        const msgBuf = fromHexString("00010203040506070809");

        const prvKey = fromHexString("0001020304050607080900010203040506070809000102030405060708090001");

        const pubKey = eddsa.prv2pub(prvKey);

        assert(F.eq(pubKey[0], F.e("13277427435165878497778222415993513565335242147425444199013288855685581939618")));
        assert(F.eq(pubKey[1], F.e("13622229784656158136036771217484571176836296686641868549125388198837476602820")));

        const pPubKey = eddsa.babyJub.packPoint(pubKey);

        const signature = eddsa.signPedersen(prvKey, msgBuf);
        // console.log(F.toString(signature.R8[0]));
        assert(F.eq(signature.R8[0], F.e("21253904451576600568378459528205653033385900307028841334532552830614710476912")));
        // console.log(F.toString(signature.R8[1]));
        assert(F.eq(signature.R8[1], F.e("20125634407542493427571099944365246191501563803226486072348038614369379124499")));
        // console.log(Scalar.toString(signature.S));
        assert(Scalar.eq(signature.S, Scalar.e("2129243915978267980511515511350111723623685317644064470882297086073041379651")));
        
        const pSignature = eddsa.packSignature(signature);

        // console.log(toHexString(pSignature));
        assert.equal(toHexString(pSignature), ""+
            "138501d9e734e73f485269bcdc29a9ef2da3fac2f5c9653761d0364f95b47eac"+
            "43e1a02b56ff3dacfdac040f3e8c2023dc259ba3f6880ca8ad246b4bfe1bb504");

        const uSignature = eddsa.unpackSignature(pSignature);
        assert(eddsa.verifyPedersen(msgBuf, uSignature, pubKey));

    });
    
    it("Sign (using Mimc7) a single 10 bytes from 0 to 9", () => {
        const F = eddsa.babyJub.F;
        const msgBuf = fromHexString("000102030405060708090000");

        const msg = eddsa.babyJub.F.e(Scalar.fromRprLE(msgBuf, 0));

        //  const prvKey = crypto.randomBytes(32);

        const prvKey = Buffer.from("0001020304050607080900010203040506070809000102030405060708090001", "hex");

        const pubKey = eddsa.prv2pub(prvKey);

        assert(F.eq(pubKey[0], F.e("13277427435165878497778222415993513565335242147425444199013288855685581939618")));
        assert(F.eq(pubKey[1], F.e("13622229784656158136036771217484571176836296686641868549125388198837476602820")));

        const pPubKey = eddsa.babyJub.packPoint(pubKey);

        const signature = eddsa.signMiMC(prvKey, msg);
        // console.log(F.toString(signature.R8[0]));
        assert(F.eq(signature.R8[0], F.e("11384336176656855268977457483345535180380036354188103142384839473266348197733")));
        // console.log(F.toString(signature.R8[1]));
        assert(F.eq(signature.R8[1], F.e("15383486972088797283337779941324724402501462225528836549661220478783371668959")));
        // console.log(Scalar.toString(signature.S));
        assert(Scalar.eq(signature.S, Scalar.e("2523202440825208709475937830811065542425109372212752003460238913256192595070")));
        
        const pSignature = eddsa.packSignature(signature);

        // console.log(toHexString(pSignature));
        assert.equal(toHexString(pSignature), ""+
            "dfedb4315d3f2eb4de2d3c510d7a987dcab67089c8ace06308827bf5bcbe02a2"+
            "7ed40dab29bf993c928e789d007387998901a24913d44fddb64b1f21fc149405");

        const uSignature = eddsa.unpackSignature(pSignature);
        assert(eddsa.verifyMiMC(msg, uSignature, pubKey));

    });

    it("Sign (using Poseidon) a single 10 bytes from 0 to 9", () => {
        const F = eddsa.babyJub.F;
        const msgBuf = fromHexString("000102030405060708090000");

        const msg = eddsa.babyJub.F.e(Scalar.fromRprLE(msgBuf, 0));

        //  const prvKey = crypto.randomBytes(32);

        const prvKey = Buffer.from("0001020304050607080900010203040506070809000102030405060708090001", "hex");

        const pubKey = eddsa.prv2pub(prvKey);

        assert(F.eq(pubKey[0], F.e("13277427435165878497778222415993513565335242147425444199013288855685581939618")));
        assert(F.eq(pubKey[1], F.e("13622229784656158136036771217484571176836296686641868549125388198837476602820")));

        const pPubKey = eddsa.babyJub.packPoint(pubKey);

        const signature = eddsa.signPoseidon(prvKey, msg);
        // console.log(F.toString(signature.R8[0]));
        assert(F.eq(signature.R8[0], F.e("11384336176656855268977457483345535180380036354188103142384839473266348197733")));
        // console.log(F.toString(signature.R8[1]));
        assert(F.eq(signature.R8[1], F.e("15383486972088797283337779941324724402501462225528836549661220478783371668959")));
        // console.log(Scalar.toString(signature.S));
        assert(Scalar.eq(signature.S, Scalar.e("1672775540645840396591609181675628451599263765380031905495115170613215233181")));
        
        const pSignature = eddsa.packSignature(signature);

        // console.log(toHexString(pSignature));
        assert.equal(toHexString(pSignature), ""+
            "dfedb4315d3f2eb4de2d3c510d7a987dcab67089c8ace06308827bf5bcbe02a2"+
            "9d043ece562a8f82bfc0adb640c0107a7d3a27c1c7c1a6179a0da73de5c1b203");

        const uSignature = eddsa.unpackSignature(pSignature);
        assert(eddsa.verifyPoseidon(msg, uSignature, pubKey));
    });


    it("Sign (using mimcsponge) a single 10 bytes from 0 to 9", () => {
        const F = eddsa.babyJub.F;
        const msgBuf = fromHexString("000102030405060708090000");

        const msg = eddsa.babyJub.F.e(Scalar.fromRprLE(msgBuf, 0));

        //  const prvKey = crypto.randomBytes(32);

        const prvKey = Buffer.from("0001020304050607080900010203040506070809000102030405060708090001", "hex");

        const pubKey = eddsa.prv2pub(prvKey);

        assert(F.eq(pubKey[0], F.e("13277427435165878497778222415993513565335242147425444199013288855685581939618")));
        assert(F.eq(pubKey[1], F.e("13622229784656158136036771217484571176836296686641868549125388198837476602820")));

        const pPubKey = eddsa.babyJub.packPoint(pubKey);

        const signature = eddsa.signMiMCSponge(prvKey, msg);
        // console.log(F.toString(signature.R8[0]));
        assert(F.eq(signature.R8[0], F.e("11384336176656855268977457483345535180380036354188103142384839473266348197733")));
        // console.log(F.toString(signature.R8[1]));
        assert(F.eq(signature.R8[1], F.e("15383486972088797283337779941324724402501462225528836549661220478783371668959")));
        // console.log(Scalar.toString(signature.S));
        assert(Scalar.eq(signature.S, Scalar.e("1868336918738674306327358602987493427631678603535639134028485964115448322340")));
        
        const pSignature = eddsa.packSignature(signature);

        // console.log(toHexString(pSignature));
        assert.equal(toHexString(pSignature), ""+
            "dfedb4315d3f2eb4de2d3c510d7a987dcab67089c8ace06308827bf5bcbe02a2"+
            "24599218a1c2e5290bf58b2eec37bfec1395179ed5e817f10f86c9e7f3702104");

        const uSignature = eddsa.unpackSignature(pSignature);
        assert(eddsa.verifyMiMCSponge(msg, uSignature, pubKey));
    });
});

describe("EdDSA js test bls12381", function () {

    let eddsa;
    let F;
    let jubjub;
    let prvKey;
    let pubKey;
    let msgBuf;
    let msg;
    this.timeout(100000);

    before(async () => {
        eddsa = await buildEddsa("bls12381");
        jubjub = eddsa.babyJub;
        F = jubjub.F;

        prvKey = fromHexString("0001020304050607080900010203040506070809000102030405060708090001");
        pubKey = eddsa.prv2pub(prvKey);

        msgBuf = fromHexString("00010203040506070809");
        msg = F.e(Scalar.fromRprLE(fromHexString("000102030405060708090000"), 0));
    });

    // A valid signature must not be valid for anything else
    function checkTampered(verify, m, m2, sig) {
        const prvKey2 = fromHexString("0101020304050607080900010203040506070809000102030405060708090001");

        assert(verify(m, sig, pubKey));
        assert(!verify(m2, sig, pubKey));
        assert(!verify(m, sig, eddsa.prv2pub(prvKey2)));
        assert(!verify(m, {R8: sig.R8, S: Scalar.add(sig.S, 1)}, pubKey));
        assert(!verify(m, {R8: sig.R8, S: Scalar.add(sig.S, jubjub.subOrder)}, pubKey));
        assert(!verify(m, {R8: jubjub.addPoint(sig.R8, sig.R8), S: sig.S}, pubKey));
        assert(!verify(m, {R8: [sig.R8[0], F.add(sig.R8[1], F.one)], S: sig.S}, pubKey));
        assert(!verify(m, sig, [pubKey[0], F.add(pubKey[1], F.one)]));
    }

    function checkPacked(sig) {
        const pSignature = eddsa.packSignature(sig);
        assert.equal(pSignature.length, 64);
        const uSignature = eddsa.unpackSignature(pSignature);
        assert(F.eq(uSignature.R8[0], sig.R8[0]));
        assert(F.eq(uSignature.R8[1], sig.R8[1]));
        assert(Scalar.eq(uSignature.S, sig.S));
        return uSignature;
    }

    it("Should be built over JubJub", () => {
        assert.equal(jubjub.curveName, "bls12381");
        assert.equal(jubjub.name, "jubjub");
        assert.equal(eddsa.pedersenHash.babyJub.name, "jubjub");
    });

    it("Should the public key be a point of the subgroup", () => {
        assert(jubjub.inSubgroup(pubKey));

        // The value is the one given by this implementation: it only detects changes.
        assert(F.eq(pubKey[0], F.e("23879368897323564401372237880776053823533183790770535500062702199312253843346")));
        assert(F.eq(pubKey[1], F.e("46382441560549725162064467098166135498687384095112579783421950031562046514545")));

        const pPubKey = jubjub.packPoint(pubKey);
        const uPubKey = jubjub.unpackPoint(pPubKey);
        assert(F.eq(uPubKey[0], pubKey[0]));
        assert(F.eq(uPubKey[1], pubKey[1]));
    });

    it("Sign (using Pedersen) a single 10 bytes from 0 to 9", () => {
        const signature = eddsa.signPedersen(prvKey, msgBuf);
        assert(jubjub.inSubgroup(signature.R8));
        assert(Scalar.lt(signature.S, jubjub.subOrder));

        const uSignature = checkPacked(signature);
        assert(eddsa.verifyPedersen(msgBuf, uSignature, pubKey));

        checkTampered(eddsa.verifyPedersen.bind(eddsa), msgBuf, fromHexString("00010203040506070808"), signature);
    });

    it("Sign (using Mimc7) a single 10 bytes from 0 to 9", () => {
        const signature = eddsa.signMiMC(prvKey, msg);
        assert(jubjub.inSubgroup(signature.R8));
        assert(Scalar.lt(signature.S, jubjub.subOrder));

        const uSignature = checkPacked(signature);
        assert(eddsa.verifyMiMC(msg, uSignature, pubKey));

        checkTampered(eddsa.verifyMiMC.bind(eddsa), msg, F.add(msg, F.one), signature);
    });

    it("Sign (using Poseidon) a single 10 bytes from 0 to 9", () => {
        const signature = eddsa.signPoseidon(prvKey, msg);
        assert(jubjub.inSubgroup(signature.R8));
        assert(Scalar.lt(signature.S, jubjub.subOrder));

        const uSignature = checkPacked(signature);
        assert(eddsa.verifyPoseidon(msg, uSignature, pubKey));

        checkTampered(eddsa.verifyPoseidon.bind(eddsa), msg, F.add(msg, F.one), signature);
    });

    it("Sign (using mimcsponge) a single 10 bytes from 0 to 9", () => {
        const signature = eddsa.signMiMCSponge(prvKey, msg);
        assert(jubjub.inSubgroup(signature.R8));
        assert(Scalar.lt(signature.S, jubjub.subOrder));

        const uSignature = checkPacked(signature);
        assert(eddsa.verifyMiMCSponge(msg, uSignature, pubKey));

        checkTampered(eddsa.verifyMiMCSponge.bind(eddsa), msg, F.add(msg, F.one), signature);
    });

    it("Should a signature not be valid with other hash", () => {
        const signature = eddsa.signPoseidon(prvKey, msg);
        assert(eddsa.verifyPoseidon(msg, signature, pubKey));
        assert(!eddsa.verifyMiMC(msg, signature, pubKey));
        assert(!eddsa.verifyMiMCSponge(msg, signature, pubKey));
    });

    // The values are the ones given by this implementation: they only detect changes.
    it("Should not change the signatures", () => {
        assert.equal(toHexString(eddsa.packSignature(eddsa.signPedersen(prvKey, msgBuf))), ""+
            "b86e945c468cd6f3a1bd4b76b3bb3fe995efb0cf6a2620c28474e7c3d764cc91"+
            "a865a30dbf0534886cdb34bab5f4b3e133ca1caa5340314aab4de9ea7612950c");
        assert.equal(toHexString(eddsa.packSignature(eddsa.signMiMC(prvKey, msg))), ""+
            "4cb49ef6c8c06e5e98b0cc32a8fe6b5df36115115ab0834002fc0eb72cdb1d5c"+
            "c1d3b78d859702c70f961ee28039f4454baa053aaf2b2a4264f425bf0ba2ea0b");
        assert.equal(toHexString(eddsa.packSignature(eddsa.signPoseidon(prvKey, msg))), ""+
            "4cb49ef6c8c06e5e98b0cc32a8fe6b5df36115115ab0834002fc0eb72cdb1d5c"+
            "3c5706b25f249675f5dce8fefe0e8180659ccebeaee66f2c77c708158dfced0a");
        assert.equal(toHexString(eddsa.packSignature(eddsa.signMiMCSponge(prvKey, msg))), ""+
            "4cb49ef6c8c06e5e98b0cc32a8fe6b5df36115115ab0834002fc0eb72cdb1d5c"+
            "44ae96437fb59fd849a356a232f0afe5ab48e34e6c5eeaf5877a74bfde46d40a");
    });

    it("Should a signature of bn128 not be valid", async () => {
        const eddsaBn128 = await buildEddsa("bn128");
        const signature = eddsaBn128.signPoseidon(prvKey, eddsaBn128.F.e(F.toObject(msg)));
        const S = signature.S;
        const R8 = [F.e(eddsaBn128.F.toObject(signature.R8[0])), F.e(eddsaBn128.F.toObject(signature.R8[1]))];
        assert(!eddsa.verifyPoseidon(msg, {R8, S}, pubKey));
    });
});
