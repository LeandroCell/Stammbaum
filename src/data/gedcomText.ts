// Family tree files are older than UTF-8 and come in many character sets.

// What the bytes from 0x80 on mean in DOS programs (code page 850).
const DOS =
  "ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0";

// ANSEL, the character set of the GEDCOM standard. It puts accents as
// separate characters in front of the letter.
const ANSEL: Record<number, string> = {
  0xa1: "Ł", 0xa2: "Ø", 0xa3: "Đ", 0xa4: "Þ", 0xa5: "Æ", 0xa6: "Œ", 0xa7: "ʹ", 0xa8: "·", 0xa9: "♭", 0xaa: "®",
  0xab: "±", 0xac: "Ơ", 0xad: "Ư", 0xae: "ʼ", 0xb0: "ʻ", 0xb1: "ł", 0xb2: "ø", 0xb3: "đ", 0xb4: "þ", 0xb5: "æ",
  0xb6: "œ", 0xb7: "ʺ", 0xb8: "ı", 0xb9: "£", 0xba: "ð", 0xbc: "ơ", 0xbd: "ư", 0xc0: "°", 0xc1: "ℓ", 0xc2: "℗",
  0xc3: "©", 0xc4: "♯", 0xc5: "¿", 0xc6: "¡", 0xc7: "ß", 0xcf: "ß",
};
const ANSEL_ACCENTS: Record<number, string> = {
  0xe0: "\u0309", 0xe1: "\u0300", 0xe2: "\u0301", 0xe3: "\u0302", 0xe4: "\u0303", 0xe5: "\u0304", 0xe6: "\u0306",
  0xe7: "\u0307", 0xe8: "\u0308", 0xe9: "\u030c", 0xea: "\u030a", 0xeb: "\ufe20", 0xec: "\ufe21", 0xed: "\u0315",
  0xee: "\u030b", 0xef: "\u0310", 0xf0: "\u0327", 0xf1: "\u0328", 0xf2: "\u0323", 0xf3: "\u0324", 0xf4: "\u0325",
  0xf5: "\u0333", 0xf6: "\u0332", 0xf7: "\u0326", 0xf8: "\u031c", 0xf9: "\u032e", 0xfa: "\ufe22", 0xfb: "\ufe23",
  0xfe: "\u0313",
};

function decodeDos(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += byte < 0x80 ? String.fromCharCode(byte) : DOS[byte - 0x80];
  return text;
}

function decodeAnsel(bytes: Uint8Array): string {
  let text = "";
  let accents = "";
  for (const byte of bytes) {
    const accent = ANSEL_ACCENTS[byte];
    if (accent) {
      accents += accent;
      continue;
    }
    text += (byte < 0x80 ? String.fromCharCode(byte) : (ANSEL[byte] ?? "\ufffd")) + accents;
    accents = "";
  }
  return text.normalize("NFC");
}

// A few broken bytes must not spoil the whole file. Undefined if it is
// another character set after all.
function decodeDamagedUtf8(bytes: Uint8Array): string | undefined {
  let raw = "";
  for (const byte of bytes) raw += String.fromCharCode(byte);
  // Programs that count bytes break long lines in the middle of a letter.
  const joined = raw.replace(/([\xc2-\xf4][\x80-\xbf]{0,2})(\r?\n\s*\d+ CONC )([\x80-\xbf]+)/g, "$1$3$2");
  const text = new TextDecoder().decode(Uint8Array.from(joined, (character) => character.charCodeAt(0)));
  const broken = text.match(/\ufffd/g)?.length ?? 0;
  const intact = text.match(/[^\0-\x7f\ufffd]/g)?.length ?? 0;
  return intact > broken ? text : undefined;
}

export function decodeGedcom(bytes: Uint8Array): string {
  const [first, second] = bytes;
  if ((first === 0xff && second === 0xfe) || (first !== 0 && second === 0)) return new TextDecoder("utf-16le").decode(bytes);
  if ((first === 0xfe && second === 0xff) || (first === 0 && second !== 0)) return new TextDecoder("utf-16be").decode(bytes);

  // Many files name the wrong character set. Text in any other one is
  // practically never valid UTF-8, so that is tried first.
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    const text = decodeDamagedUtf8(bytes);
    if (text) return text;
    const head = new TextDecoder("windows-1252").decode(bytes.subarray(0, 4000));
    const name = head.match(/^\s*1 CHAR +(.+)/m)?.[1].trim().toUpperCase() ?? "";
    if (name === "ANSEL") return decodeAnsel(bytes);
    if (!name.includes("WINDOWS") && /^(IBM|OEM|CP ?(437|850)|MS-?DOS)/.test(name)) return decodeDos(bytes);
    return new TextDecoder(name.startsWith("MAC") ? "macintosh" : "windows-1252").decode(bytes);
  }
}
