const T=require('../clock-it/src/times.js'),P=require('../clock-it/src/places.js');let bad=0,n=0;
const NOW=Date.parse('2026-12-28T10:00:00Z'); // 11:00 Berlin, 19:00 Tokyo
const run=(txt,zone='Europe/Berlin',mine='Asia/Tokyo',now=NOW)=>T.findTimes(txt).filter(t=>t.whose!=='yours').map(t=>{const r=T.convert(t,t.zone?.zone||zone,mine,now);return (t.sure?'':'~')+T.quote(t)+'='+T.say(r)}).join('; ');
const eq=(a,b,l)=>{n++;if(a!==b){bad++;console.log('FAIL',JSON.stringify(l),'\n   got ',a,'\n   want',b)}};
const c=(t,w,...r)=>eq(run(t,...r),w,t);
c('call at 9am?','9am=5pm');c('can you do 9 am tomorrow','9 am=5pm');c('at 9?','~9am=5pm');c('call at 7?','~7pm=3am the next day');
c('7 tonight works','7pm=3am the next day');c('21:30','21:30=5:30am the next day');c('9:30 ok','~9:30am=5:30pm');c('09:30','09:30=5:30pm');
c('free 7-9pm','7-9pm=3am to 5am the next day');c('from 3 to 5','~3pm to 5pm=11pm to 1am');c('between 3 and 5pm','3 and 5pm=11pm to 1am');c('9am-5pm','9am-5pm=5pm to 1am');c('11-1pm','11-1pm=7pm to 9pm');
c('7 or 8pm?','7pm=3am the next day; 8pm=4am the next day');c('at 7 or 8?','~7pm=3am the next day; ~8pm=4am the next day');
c('um 21 Uhr','21 Uhr=5am the next day');c("7 o'clock in the morning","7 o'clock=3pm");c('noon?','noon=8pm');c('midnight','midnight=8am');c('around 5ish','~5pm=1am the next day');
c('9am your time','');c('9am my time','9am=5pm');c('9am for you?','');
c('3pm EST','3pm=5am the next day');c('10am London time','10am=7pm');c('10 am (GMT+1)','10 am=6pm');c('5pm UTC','5pm=2am the next day');c('9am tomorrow London time','9am=6pm');c('8pm PKT','8pm=midnight'.replace('midnight','12am the next day'));c('3pm or 5pm ET','3pm=5am the next day; 5pm=7am the next day');c('3pm in Karachi','3pm=7pm');c('8am PT / 11am ET','8am=1am the next day; 11am=1am the next day');
for(const s of ['I have 7 cats','at 7 people','2026-12-28','12/28/2026','call +49 30 12 34','$9 each','version 3.5','at 5% off','Dec 9 works','9 December','room 7','covid-19','ratio 16:9','in 2 hours','2h drive','I am 7','at 12 Main Street','http://x.co/9:30x','he was 9 and I was 10','1:2 score','5 or 6 people'])c(s,'');
c('Dec 12 - 9am works','9am=5pm');c('It est 9am est beau','9am=5pm');c('um 9 ist gut','');
c('good morning! call at 7?','~7pm=3am the next day');c('Jan 5 at 9am','9am=5pm');c('at 9 😊','~9am=5pm');c('9am and at 10am','9am=5pm; 10am=6pm');c('9.30pm','9.30pm=5:30am the next day');c('Friday 9 a.m.','9 a.m.=5pm');
// summer time: Berlin is 7 hours behind Tokyo in summer; US and Europe switch on different weekends
c('July 5 at 9am','9am=4pm');c('9am',"9am=4pm",'Europe/Berlin','Asia/Tokyo',Date.parse('2026-07-01T00:00Z'));c('9am EDT','9am=2pm','Asia/Tokyo','Europe/Berlin',Date.parse('2026-03-20T00:00Z'));
c('9am','9am=8am the next day'.replace(' the next day',''),'Asia/Karachi','Asia/Kabul'.replace('Kabul','Tashkent').replace('Tashkent','Dubai'));c('2am','2am=12pm the day before','Asia/Tokyo','America/New_York'.replace('New_York','New_York'),NOW);
c('9am','9am=6:45am','Asia/Singapore','Asia/Kathmandu'.replace('Asia','Asia'),NOW);
eq(T.readShare(T.shareText('Europe/Berlin')),'Europe/Berlin','share');eq(T.readShare('My time zone is X (No/Where)'),null,'bad share');eq(T.readShare('hey My time zone is Berlin (Europe/Berlin)'),null,'quoted share');
eq(P.search('rawal')[0].zone,'Asia/Karachi','search');eq(P.search('san fr')[0].label,'San Francisco','search2');eq(P.search('ulaan')[0]?.label,'Ulaanbaatar','search3');
console.log(`${n-bad} of ${n} passed`);process.exit(bad?1:0)
