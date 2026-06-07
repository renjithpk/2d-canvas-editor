export type StairFlightInputs = {
  id: string;
  xLeft?: number;
  xRight?: number;
  startY: number;
  totalHeight?: number;
  targetRiser: number;
  targetTread: number;
  dir: 1 | -1;
};

export type StairFlightGeometry = {
  leftAnchorX: number;
  rightAnchorX: number;
  startX: number;
  startY: number;
  steps: number;
  actualRiser: number;
  actualTread: number;
  totalHeight: number;
  length: number;
  dir: 1 | -1;
};

export function resolveStairFlight(inp: StairFlightInputs): StairFlightGeometry {
  const { id, targetRiser, targetTread, startY, dir } = inp;
  const hasStart = inp.xLeft !== undefined;
  const hasEnd = inp.xRight !== undefined;
  const hasBoth = hasStart && hasEnd;
  const hasHeight = inp.totalHeight !== undefined;

  if (!hasStart && !hasEnd) {
    throw new Error(`StairFlight '${id}': must provide at least one of xLeft or xRight`);
  }
  if (hasBoth && hasHeight) {
    throw new Error(
      `StairFlight '${id}': totalHeight is redundant when both xLeft and xRight are given — ` +
      `height is derived from the span. Remove totalHeight.`
    );
  }
  if (!hasBoth && !hasHeight) {
    throw new Error(
      `StairFlight '${id}': totalHeight is required when only one anchor (${hasStart ? 'xLeft' : 'xRight'}) is given`
    );
  }

  // Safety clamps for inputs
  const safeTargetRiser = (typeof targetRiser === 'number' && targetRiser > 0) ? targetRiser : 7;
  const safeTargetTread = (typeof targetTread === 'number' && targetTread > 0) ? targetTread : 11;

  let length: number;
  let totalHeight: number;
  let steps: number;
  let actualRiser: number;

  if (hasBoth) {
    length = inp.xRight! - inp.xLeft!;
    if (length <= 0) {
      length = 1; // Safeguard against negative or zero length
    }
    steps = Math.max(2, Math.round(length / safeTargetTread) + 1);
    actualRiser = safeTargetRiser;
    totalHeight = steps * actualRiser;
  } else {
    totalHeight = Math.max(0, inp.totalHeight!);
    steps = Math.max(1, Math.round(totalHeight / safeTargetRiser));
    actualRiser = steps > 0 ? totalHeight / steps : safeTargetRiser;
    length = (steps - 1) * safeTargetTread;
  }

  const actualTread = hasBoth ? length / (steps - 1) : safeTargetTread;

  const leftAnchorX = hasStart ? inp.xLeft! : inp.xRight! - length;
  const rightAnchorX = leftAnchorX + length;
  const startX = dir === 1 ? leftAnchorX : rightAnchorX;

  return { leftAnchorX, rightAnchorX, startX, startY, steps, actualRiser, actualTread, totalHeight, length, dir };
}

export type StairBoxGeometry = {
  steps: number;
  totalHeight: number;
  actualRiser: number;
  actualRunner: number;
};

export function resolveStairBox(props: {
  zFront?: number;
  zBack?: number;
  totalHeight?: number;
  runner?: number;
  riser?: number;
}): StairBoxGeometry {
  const { zFront, zBack, totalHeight, runner, riser } = props;
  const hasSpan = zFront !== undefined && zBack !== undefined;
  const hasHeight = totalHeight !== undefined;

  if (!hasSpan && !hasHeight) {
    throw new Error('StairBox: provide either (zFront + zBack) for span-fixed or totalHeight for height-fixed mode');
  }
  if (hasSpan && hasHeight) {
    throw new Error('StairBox: totalHeight is redundant when zFront and zBack are given — remove totalHeight');
  }
  if (runner === undefined) throw new Error('StairBox: runner (tread depth) is required');
  if (riser === undefined) throw new Error('StairBox: riser height is required');

  if (hasSpan) {
    const geo = resolveStairFlight({
      id: 'stair-box',
      xLeft: zFront!,
      xRight: zBack!,
      startY: 0,
      targetRiser: riser,
      targetTread: runner,
      dir: 1,
    });
    return { steps: geo.steps, totalHeight: geo.totalHeight, actualRiser: geo.actualRiser, actualRunner: geo.actualTread };
  } else {
    const geo = resolveStairFlight({
      id: 'stair-box',
      xLeft: 0,
      startY: 0,
      totalHeight: totalHeight!,
      targetRiser: riser,
      targetTread: runner,
      dir: 1,
    });
    return { steps: geo.steps, totalHeight: geo.totalHeight, actualRiser: geo.actualRiser, actualRunner: geo.actualTread };
  }
}
