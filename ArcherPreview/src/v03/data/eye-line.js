// Where the middle between somebody's eyes is, and which way the face looks when it looks straight ahead: both from the Head joint, in its own axes and units
// (eye-line.js). Worked out from the eyes of each face sheet and the bind pose, in which all of them look level ahead; tests/v04-eye-line.test.js works them out again.
// By the cast's own word for them (cast-life.js), 'elena' and 'joachim' for the two of chapter 2; 'warrior': the hero of chapter 1, and Rika, who has her bones.
const row=(eye,ahead)=>Object.freeze({eye:Object.freeze(eye),ahead:Object.freeze(ahead)}),TRIPO=[-.0847,.1601,.9835],OURS=[-.0927,0,.9957],SEAT=[0,0,1];
export const EYES=Object.freeze({
 elena:row([-.0062,.092,.118],[-.0464,-.0126,.9988]),'fallen-elena':row([-.0062,.092,.118],[-.0464,-.0126,.9988]),joachim:row([-.0001,.0006,.00099],[-.0489,.0599,.997]),
 driver:row([-.0027,.110,.123],[-.0197,.0348,.9992]),'chief-son':row([-.004,.1225,.1133],[-.0005,.0726,.9974]),vivian:row([-.0056,.0719,.1056],[-.0452,.0153,.9989]),
 'trainee-boy':row([-.0139,.0929,.1332],OURS),'trainee-girl':row([-.0127,.087,.129],OURS),guard:row([-.0076,.0818,.0709],OURS),
 smith:row([-.0094,.1479,.128],TRIPO),innkeeper:row([-.0231,.0798,.1719],TRIPO),elder:row([-.0159,.0711,.2142],TRIPO),herbalist:row([-.021,.1251,.2449],TRIPO),youth:row([-.0142,.1305,.1474],TRIPO),chief:row([-.0061,.1452,.1389],TRIPO),
 valtan:row([-.0046,.1211,.1604],SEAT),'sword-instructor':row([-.0046,.1211,.1604],SEAT),
 warrior:row([.0496,.0605,-.0115],[.9308,.2631,-.2538]),
});
