import { SOURCE_ADDRESS_WORDS } from './addressVocabulary.js';
const ADDRESS_MASK = 0x00ff_ffff;
const ADDRESS_WORD_COUNT = 256;
function hashText(value) {
    let hash = 2_166_136_261;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 16_777_619);
    }
    return hash >>> 0;
}
function wordAt(index) {
    const word = SOURCE_ADDRESS_WORDS[index];
    if (!word)
        throw new Error(`Source address vocabulary is missing word ${index}.`);
    return word;
}
function addressForSourceKey(sourceKey, salt) {
    const value = hashText(`${salt}\0${sourceKey}`) & ADDRESS_MASK;
    return [
        wordAt((value >>> 16) & 0xff),
        wordAt((value >>> 8) & 0xff),
        wordAt(value & 0xff),
    ].join(' ');
}
export function sourceKeyFor(source) {
    return `${source.projectRelativeFile}:${source.line}:${source.column}`;
}
export function compileSourceAddressIndex(options) {
    if (SOURCE_ADDRESS_WORDS.length !== ADDRESS_WORD_COUNT) {
        throw new Error('Source address vocabulary must contain exactly 256 words.');
    }
    const sourceByKey = new Map();
    for (const source of options.sources)
        sourceByKey.set(sourceKeyFor(source), source);
    const addressBySourceKey = {};
    const sourceByAddress = {};
    const sourceKeys = Array.from(sourceByKey.keys()).sort();
    for (const sourceKey of sourceKeys) {
        const source = sourceByKey.get(sourceKey);
        if (!source)
            throw new Error(`Source address input disappeared: ${sourceKey}`);
        const address = addressForSourceKey(sourceKey, options.addressSalt);
        const collision = sourceByAddress[address];
        if (collision) {
            throw new Error(`Source address collision for ${sourceKeyFor(collision)} and ${sourceKey}: ${address}`);
        }
        addressBySourceKey[sourceKey] = address;
        sourceByAddress[address] = source;
    }
    return {
        schemaVersion: 1,
        projectId: options.projectId,
        addressVersion: options.addressVersion,
        addressSalt: options.addressSalt,
        addressBySourceKey,
        sourceByAddress,
    };
}
export function normalizeSourceAddress(value) {
    return value
        .toLowerCase()
        .replaceAll(/[^a-z\s-]/g, ' ')
        .replaceAll(/\s+/g, ' ')
        .trim();
}
function wordDistance(left, right) {
    const leftWords = left.split(' ');
    const rightWords = right.split(' ');
    if (leftWords.length !== 3 || rightWords.length !== 3)
        return 3;
    return leftWords.reduce((distance, word, index) => distance + (word === rightWords[index] ? 0 : 1), 0);
}
export function matchSourceAddress(input, candidates) {
    const normalized = normalizeSourceAddress(input);
    if (candidates.includes(normalized)) {
        return { status: 'resolved', address: normalized, recovered: false };
    }
    const recoverable = candidates.filter((candidate) => wordDistance(candidate, normalized) === 1);
    const recovered = recoverable[0];
    if (recoverable.length === 1 && recovered) {
        return { status: 'resolved', address: recovered, recovered: true };
    }
    if (recoverable.length > 1) {
        return { status: 'ambiguous', candidates: recoverable };
    }
    return { status: 'not-found' };
}
//# sourceMappingURL=sourceAddresses.js.map