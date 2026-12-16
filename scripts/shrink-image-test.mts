// Rules for shrinking photos in the browser before upload (src/components/upload/shrink-image.ts): which files are
// shrunk, the size they're shrunk to, when the original is kept, and the name the smaller copy goes by. The canvas
// part needs a browser; this checks the decisions around it.
// Run with `node --experimental-strip-types --no-warnings scripts/shrink-image-test.mts`.
import { canShrink, fitLongEdge, isHeic, keepShrunk, shrinkImage, shrunkName, SHRINK_LONG_EDGE, SHRINK_MAX_PIXELS, SHRINK_QUALITY, worthShrinking } from "../src/components/upload/shrink-image.ts";

let failures = 0;
const check = (ok: boolean, what: string) => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
};

check(SHRINK_LONG_EDGE >= 2000 && SHRINK_LONG_EDGE <= 2400 && SHRINK_QUALITY === 0.85, "long edge 2000-2400 px (the server's own 2400), JPEG at 0.85");
check(["a.jpg", "a.JPEG", "a.png", "a.webp", "a.heic", "a.HEIF"].every((n) => canShrink(n)), "JPEG, PNG, WebP and HEIC are shrunk");
check(["a.pdf", "a.docx", "a.txt", "a.prompt", "a.gif", "noext"].every((n) => !canShrink(n)), "documents, topics and other files are not");
check(isHeic("IMG_1.HEIC") && isHeic("photo", "image/heic") && !isHeic("a.jpg", "image/jpeg"), "HEIC known by extension or type");

const phone = fitLongEdge(4032, 3024);
check(SHRINK_MAX_PIXELS === 1600 * 1200, "about 1600 x 1200 pixels at most");
check(phone.width === 1600 && phone.height === 1200, "a 12 MP phone photo goes to 1600 x 1200");
const portrait = fitLongEdge(3024, 4032);
check(portrait.height === 1600 && portrait.width === 1200, "portrait keeps its shape");
const small = fitLongEdge(1600, 1200);
check(small.width === 1600 && small.height === 1200, "never enlarged");
const pano = fitLongEdge(12000, 1000);
check(pano.width === 2400 && pano.height === 200, "a panorama's long edge is the limit");
const receipt = fitLongEdge(1000, 6000);
check(receipt.height === 2400 && receipt.width === 400, "a long receipt keeps its long edge up to 2400 (not squeezed narrow)");

check(worthShrinking(3_600_000, 4032, 3024), "a 3.6 MB 12 MP photo is shrunk");
check(worthShrinking(2_200_000, 2000, 1500), "a big PNG screenshot within the edge is re-encoded (bytes)");
check(worthShrinking(900_000, 2000, 1500), "over 1600 x 1200 pixels: shrunk");
check(!worthShrinking(500_000, 1600, 1200), "within the pixels and under 1.5 MB: sent as it is");
check(worthShrinking(200_000, 1000, 800, true), "HEIC is always converted");

check(keepShrunk(3_600_000, 700_000) && !keepShrunk(1_000_000, 950_000) && !keepShrunk(1_000_000, 0), "the copy is kept only when clearly smaller");
check(keepShrunk(500_000, 900_000, true), "a HEIC's JPEG is kept even if bigger (the server can't read HEIC)");

check(shrunkName("notes.png") === "notes.jpg" && shrunkName("IMG_0042.HEIC") === "IMG_0042.jpg" && shrunkName("scan.webp") === "scan.jpg", "renamed to .jpg");
check(shrunkName("photo.jpeg") === "photo.jpeg" && shrunkName("Lecture 3.JPG") === "Lecture 3.JPG", "a JPEG keeps its name");
check(shrunkName("my.notes.v2.png") === "my.notes.v2.jpg" && shrunkName(".png") === "photo.jpg", "dots in names and an empty base handled");

// Outside a browser (and for anything that isn't a photo) the original comes back untouched, never an error.
const file = new File([new Uint8Array(10)], "notes.png", { type: "image/png" });
check((await shrinkImage(file)) === file, "without a browser the original is returned");

console.log(failures ? `\n${failures} failed` : "\nall passed");
process.exit(failures ? 1 : 0);
