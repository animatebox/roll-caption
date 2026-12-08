"use client";

/**
 * AnimateBox.dev — Roll Caption (React)
 * https://animatebox.dev
 *
 * Thin client wrapper around createRollCaption. Children must include
 * elements marked with data-line.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

import { useEffect, useRef } from "react";
import { createRollCaption } from "./roll-caption.js";
import "./RollCaption.css";

/**
 * @param {{
 *   children?: import("react").ReactNode,
 *   smallSize?: number,
 *   bigSize?: number,
 *   smallLetter?: number,
 *   bigLetter?: number,
 *   smallGap?: [number, number],
 *   bigGap?: [number, number],
 *   smallBurst?: number,
 *   bigBurst?: number,
 *   roll?: number,
 *   seed?: number | null,
 *   autoplay?: boolean,
 *   replayOnClick?: boolean,
 *   color?: string | null,
 *   className?: string,
 *   as?: keyof HTMLElementTagNameMap,
 * }} props
 */
export function RollCaption({
  children,
  smallSize = 20,
  bigSize = 80,
  smallLetter = 0.01,
  bigLetter = 0.045,
  smallGap = [0.04, 0.1],
  bigGap = [0.3, 0.45],
  smallBurst = 3,
  bigBurst = 1,
  roll = 0.22,
  seed = null,
  autoplay = true,
  replayOnClick = true,
  color = null,
  className = "",
  as: Tag = "div",
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const instance = createRollCaption(root, {
      smallSize,
      bigSize,
      smallLetter,
      bigLetter,
      smallGap,
      bigGap,
      smallBurst,
      bigBurst,
      roll,
      seed,
      autoplay,
      replayOnClick,
      color,
    });

    return () => instance.destroy();
  }, [
    smallSize,
    bigSize,
    smallLetter,
    bigLetter,
    smallGap,
    bigGap,
    smallBurst,
    bigBurst,
    roll,
    seed,
    autoplay,
    replayOnClick,
    color,
    children,
  ]);

  return (
    <Tag
      ref={rootRef}
      className={`ab-roll-caption ${className}`.trim()}
      data-animatebox="roll-caption"
      data-ab-brand="AnimateBox.dev"
    >
      {children}
    </Tag>
  );
}

export default RollCaption;
