/**
 * Names that other players should not have to read. Vietnamese marks make the difference between a
 * harmless word and a bad one, so most words count only with their marks and only as whole words.
 * Add to the lists freely: lower case, words of a phrase separated by one space.
 */
const WHOLE = [
  // Vietnamese
  'lồn', 'lồz', 'loz', 'cặc', 'cặk', 'buồi', 'địt', 'đit', 'đjt', 'djt', 'đụ', 'đĩ', 'điếm', 'đéo', 'cứt', 'dái', 'dâm', 'đm', 'đmm', 'đcm', 'dcm', 'dmm', 'cmm',
  'vcl', 'vkl', 'clgt', 'đù má', 'đù mẹ', 'mẹ mày', 'má mày', 'chó đẻ', 'đồ chó', 'hiếp dâm', 'bú cu',
  // The same without marks, where nothing else can be meant
  'dit me', 'dit con me', 'djt me', 'du ma', 'du me', 'vai lon', 'cho de', 'hiep dam', 'thu dam',
  // English
  'cunt', 'cunts', 'shit', 'shits', 'shitty', 'bullshit', 'dick', 'dicks', 'dickhead', 'cock', 'cocks', 'sex', 'sexy', 'asshole', 'penis', 'vagina', 'rape', 'rapist',
  'slut', 'nazi', 'kkk', 'cum', 'boobs',
  // Pretending to belong to the game
  'admin', 'administrator', 'moderator', 'mod', 'gm', 'system', 'quản trị', 'quản trị viên', 'quan tri', 'quan tri vien', 'hệ thống', 'he thong',
];
/** Bad wherever they appear. */
const ANYWHERE = ['fuck', 'nigger', 'nigga', 'faggot', 'bitch', 'pussy', 'whore', 'hitler', 'porn'];

/** Every letter may be repeated, and the words of a phrase may be written as one. */
const loose = (words: string) => [...words].map((c) => (c === ' ' ? ' ?' : `${c}+`)).join('');
const WHOLE_WORDS = new RegExp(` (?:${WHOLE.map((w) => loose(w.normalize('NFC'))).join('|')}) `, 'u');
const PARTS = new RegExp(ANYWHERE.map(loose).join('|'), 'u');

const DIGITS: Readonly<Record<string, string>> = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 7: 't' };
/** Letters of other alphabets that look like ours. */
const TWINS: Readonly<Record<string, string>> = { а: 'a', е: 'e', о: 'o', с: 'c', р: 'p', х: 'x', у: 'u', і: 'i', к: 'k', м: 'm', т: 't', н: 'n', ı: 'i', ο: 'o', α: 'a', υ: 'u', κ: 'k', ι: 'i' };

/** Letters that stand alone are read as one word: "f u c k". */
const joined = (words: readonly string[]) =>
  ` ${words
    .filter((w) => w !== '')
    .join(' ')
    .replace(/(?<=^| )(\p{L}) (?=\p{L}(?: |$))/gu, '$1')} `;

/** Whether a name is offensive or pretends to be somebody of the game. */
export function isOffensive(name: string): boolean {
  const plain = [...name.normalize('NFKC').toLowerCase()].map((c) => TWINS[c] ?? c).join('').normalize('NFC');
  // Digits may stand for letters or only decorate.
  const readings = ['i', 'l'].map((one) => plain.replace(/1/g, one).replace(/[03457]/g, (d) => DIGITS[d]!));
  readings.push(plain.replace(/\p{Nd}+/gu, ''));
  return readings.some((text) => {
    // Dots and lines separate words, or hide one.
    const apart = joined(text.split(/[ ._-]+/));
    const together = joined(text.replace(/[._-]+/g, '').split(/ +/));
    return WHOLE_WORDS.test(apart) || WHOLE_WORDS.test(together) || PARTS.test(text.replace(/[ ._-]+/g, ''));
  });
}
