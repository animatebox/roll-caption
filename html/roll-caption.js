/**
 * AnimateBox.dev — Roll Caption (HTML/JS)
 * https://animatebox.dev
 *
 * Caption-style readout: short word bursts land letter by letter, then
 * finished rows roll up so each new line writes at the bottom. Built with
 * GSAP + SplitText.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

/* Classic script — expects window.gsap / SplitText from vendor/gsap/dist/*.min.js (file:// safe). */
const gsap = globalThis.gsap;
const SplitText = globalThis.SplitText;
if (!gsap) {
  throw new Error(
    "createRollCaption: window.gsap missing — load ../vendor/gsap/dist/gsap.min.js first",
  );
}
if (!SplitText) {
  throw new Error(
    "createRollCaption: SplitText missing — load ../vendor/gsap/dist/SplitText.min.js after gsap.min.js",
  );
}
gsap.registerPlugin(SplitText);

const DEFAULTS = {
  /**
   * Font-size (px) treated as “small” — faster letters, shorter gaps,
   * more words per burst.
   */
  smallSize: 20,
  /** Font-size (px) treated as “big” — slower, one-word bursts. */
  bigSize: 80,
  /** Seconds per letter at smallSize. */
  smallLetter: 0.01,
  /** Seconds per letter at bigSize. */
  bigLetter: 0.045,
  /** [min, max] pause between bursts at smallSize (seconds). */
  smallGap: [0.04, 0.1],
  /** [min, max] pause between bursts at bigSize (seconds). */
  bigGap: [0.3, 0.45],
  /** Max words in one burst at smallSize. */
  smallBurst: 3,
  /** Max words in one burst at bigSize. */
  bigBurst: 1,
  /** Seconds the rows take to roll up one row. */
  roll: 0.22,
  /** Optional seed for deterministic bursts (null = random). */
  seed: null,
  /** Auto-play on create (honors reduced motion → show). */
  autoplay: true,
  /** Replay when the root is clicked. */
  replayOnClick: true,
  /** Theme token applied as CSS variable. */
  color: null,
};

/**
 * @param {number} seed
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {() => number} rng
 * @param {number} min
 * @param {number} max
 * @param {number} [snap]
 */
function randomBetween(rng, min, max, snap) {
  const value = min + (max - min) * rng();
  if (snap == null) return value;
  return Math.round(value / snap) * snap;
}

/**
 * @param {HTMLElement} root
 * @param {typeof DEFAULTS} opts
 */
function applyTheme(root, opts) {
  if (opts.color) root.style.setProperty("--ab-rc-color", opts.color);
}

/**
 * @param {HTMLElement | string} target
 * @param {Partial<typeof DEFAULTS>} options
 */
function createRollCaption(target, options = {}) {
  const root =
    typeof target === "string" ? document.querySelector(target) : target;
  if (!root) throw new Error("createRollCaption: root element not found");

  const opts = { ...DEFAULTS, ...options };
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  root.classList.add("ab-roll-caption");
  root.dataset.animatebox = "roll-caption";
  root.dataset.abBrand = "AnimateBox.dev";
  applyTheme(root, opts);

  const lineEls = [...root.querySelectorAll("[data-line]")];
  if (!lineEls.length) {
    throw new Error("createRollCaption: mark each line with [data-line]");
  }

  const plain = lineEls.map((line) => line.textContent.trim()).join(" ");
  const sr = document.createElement("p");
  sr.className = "ab-roll-caption__sr";
  sr.textContent = plain;
  root.before(sr);
  root.setAttribute("aria-hidden", "true");

  /** @type {HTMLElement[][]} */
  const words = [];
  /** @type {HTMLElement[]} */
  const chars = [];
  /** @type {ReturnType<typeof SplitText.create>[]} */
  const splits = [];

  lineEls.forEach((line) => {
    const split = SplitText.create(line, {
      type: "words, chars",
      wordsClass: "ab-roll-caption__word",
      charsClass: "ab-roll-caption__char",
    });
    splits.push(split);
    split.words.forEach((wordEl) => {
      words.push(split.chars.filter((char) => wordEl.contains(char)));
    });
    chars.push(...split.chars);
    line.classList.add("is-ready");
  });

  /** @type {{ top: number; words: HTMLElement[][] }[]} */
  let rows = [];
  let row = 0;
  /** @type {gsap.core.Timeline | null} */
  let timeline = null;
  let destroyed = false;

  let rng =
    opts.seed == null ? Math.random : createRng(Number(opts.seed) || 1);

  const onResize = () => {
    if (destroyed) return;
    refresh();
  };
  window.addEventListener("resize", onResize);

  const onClick = () => {
    if (destroyed || reducedMotion) return;
    play();
  };
  if (opts.replayOnClick) root.addEventListener("click", onClick);

  function measure() {
    gsap.set(lineEls, { y: 0 });
    const box = root.getBoundingClientRect();
    rows = [];
    words.forEach((word) => {
      if (!word.length) return;
      const top = word[0].getBoundingClientRect().top - box.top;
      let current = rows[rows.length - 1];
      if (!current || Math.abs(top - current.top) > 1) {
        current = { top, words: [] };
        rows.push(current);
      }
      current.words.push(word);
    });
  }

  function offset(rowIndex) {
    const last = rows[rows.length - 1];
    return last && rows[rowIndex] ? last.top - rows[rowIndex].top : 0;
  }

  function refresh() {
    if (!timeline?.isActive()) return;
    measure();
    gsap.set(lineEls, { y: offset(row) });
  }

  function reset() {
    timeline?.kill();
    timeline = null;
    gsap.set(chars, { clearProps: "opacity" });
    gsap.set(lineEls, { clearProps: "transform" });
    row = 0;
  }

  function show() {
    timeline?.kill();
    timeline = null;
    gsap.set(chars, { opacity: 1 });
    gsap.set(lineEls, { clearProps: "transform" });
    row = 0;
  }

  function play() {
    if (destroyed) return;
    if (reducedMotion) {
      show();
      return;
    }

    reset();
    measure();

    const em = parseFloat(getComputedStyle(root).fontSize);
    const share = gsap.utils.mapRange(
      opts.smallSize,
      opts.bigSize,
      0,
      1,
      gsap.utils.clamp(opts.smallSize, opts.bigSize, em),
    );
    const letter =
      opts.smallLetter + (opts.bigLetter - opts.smallLetter) * share;
    const gap = [0, 1].map(
      (i) => opts.smallGap[i] + (opts.bigGap[i] - opts.smallGap[i]) * share,
    );
    const burst = Math.round(
      opts.smallBurst + (opts.bigBurst - opts.smallBurst) * share,
    );

    row = 0;
    gsap.set(lineEls, { y: offset(0) });
    timeline = gsap.timeline();

    let time = 0;
    rows.forEach((currentRow, rowIndex) => {
      if (rowIndex > 0) {
        timeline.to(
          lineEls,
          {
            y: () => offset(rowIndex),
            duration: opts.roll,
            ease: "power2.inOut",
            onStart: () => {
              row = rowIndex;
            },
          },
          time,
        );
        time += opts.roll * 0.6;
      }

      let index = 0;
      while (index < currentRow.words.length) {
        const count = randomBetween(rng, 1, burst, 1);
        const burstChars = currentRow.words
          .slice(index, index + count)
          .flat();
        index += count;
        burstChars.forEach((char, i) => {
          timeline.set(char, { opacity: 1 }, time + i * letter);
        });
        time +=
          burstChars.length * letter + randomBetween(rng, gap[0], gap[1]);
      }
    });
  }

  function setOptions(next = {}) {
    Object.assign(opts, next);
    applyTheme(root, opts);
    if (next.seed != null) {
      rng = createRng(Number(next.seed) || 1);
    } else if (Object.prototype.hasOwnProperty.call(next, "seed")) {
      rng = Math.random;
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    timeline?.kill();
    timeline = null;
    window.removeEventListener("resize", onResize);
    root.removeEventListener("click", onClick);
    splits.forEach((split) => split.revert());
    lineEls.forEach((line) => line.classList.remove("is-ready"));
    sr.remove();
    root.removeAttribute("aria-hidden");
    root.classList.remove("ab-roll-caption");
    delete root.dataset.animatebox;
    delete root.dataset.abBrand;
  }

  if (reducedMotion) {
    show();
  } else if (opts.autoplay) {
    const start = () => play();
    if (document.fonts?.ready) document.fonts.ready.then(start);
    else start();
  } else {
    reset();
  }

  return {
    play,
    reset,
    show,
    refresh,
    setOptions,
    destroy,
  };
}

globalThis.createRollCaption = createRollCaption;
