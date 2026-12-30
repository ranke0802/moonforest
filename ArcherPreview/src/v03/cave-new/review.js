// Where the buttons of the review bar (?preview=cave&cave=new, cave-preview.js) put her: one place for every room, as one comes into it, and what she looks at. Korean only: the bar is for the author.
const P=(name,x,z,look,more={})=>Object.freeze({name,x,z,look:Object.freeze(look),...more});
export const REVIEW_PLACES=Object.freeze([
 P('입구',37,45.6,[31.5,36]),P('달빛 벼랑',25.4,24.6,[28,-6]),P('마나석 홀',-30.6,19.8,[-43.4,14.6],{beta:1.36}),P('실험실',-36,-9.4,[-35.6,-22]),P('엘레나의 방',-4.6,-29.8,[-8.6,-34],{radius:7}),
 P('계단',29,2,[29,-12]),P('성소',29,-15.4,[29,-39.5]),P('새벽 틈',55.4,-34.2,[57.6,-24]),
]);
