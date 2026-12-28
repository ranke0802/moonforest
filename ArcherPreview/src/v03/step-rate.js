// How fast legs may go (2026-12-29, user: "엘레나 달리기나 말타는 부분이 너무 빠르게 움직임"). A clip played as fast as the ground asks for keeps the
// feet still on it, but above a run's own pace nobody steps faster and faster: the steps get longer. Elena took 4.5 steps a second at a
// sprint and the horse 3.5 strides, where people take three to four and a horse two and a half at most. Past `from` only a part of what
// is asked for goes into the legs; the feet slide by the rest, in the air for the most part.
export const EASED=Object.freeze({run:Object.freeze({from:1.02,share:.4}),gallop:Object.freeze({from:1.2,share:.35})});
export function stepRate(rate,{from,share}=EASED.run){return rate>from?from+(rate-from)*share:rate;}
// The apprentice in her long skirt is slower on foot than the armed: of the player's own pace.
export const SKIRT_PACE=.88;
