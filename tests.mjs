// Run with node --test tests.mjs. Extract the actual inline rules, with no DOM shim.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const [rules,app]=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
new Function(app);
const {supportsVisionCanvas,graphicsFailure}=new Function(rules+';return {supportsVisionCanvas,graphicsFailure}')();
test('WebGL probe rejects missing, blocked or lost contexts',()=>{
  assert.equal(supportsVisionCanvas({getContext:()=>null}),false);
  assert.equal(supportsVisionCanvas({getContext(){throw Error('blocked')}}),false);
  for(const lost of [true,false]){
    const canvas={getContext:type=>type==='webgl2'?{isContextLost:()=>lost}:null};
    assert.equal(supportsVisionCanvas(canvas),!lost);
  }
});
test('late MediaPipe graphics errors switch to software, unrelated failures stay local',()=>{
  assert.equal(graphicsFailure(Error('Failed to create WebGL canvas context when passing video frame.')),true);
  assert.equal(graphicsFailure(Error('GL context lost')),true);
  assert.equal(graphicsFailure(TypeError("Cannot read properties of undefined (reading 'activeTexture')")),true);
  assert.equal(graphicsFailure(Error('Failed to fetch')),false);
});
const {heartState,heartCenter,updateHeart,cover,project,breathState,breathSample,handInfo,getTimeOfDay,classifyWeather,cityTime,parseCities,parseWeather}=
  new Function(rules+';return {heartState,heartCenter,updateHeart,cover,project,breathState,breathSample,handInfo,getTimeOfDay,classifyWeather,cityTime,parseCities,parseWeather}')();

test('cover crop and horizontal mirroring agree',()=>{
  const r=cover(600,600,1280,720);
  assert.deepEqual(project({x:.5,y:.5},r),{x:300,y:300});
  assert.ok(project({x:0,y:.5},r).x>600);
});
function quiet(b,windows,level){
  for(let i=0;i<windows;i++){
    breathSample(b,level);
    assert.equal(b.strength,0);
  }
}
test('first two seconds only calibrate, including a loud final sample',()=>{
  const b=breathState();
  quiet(b,99,.003);
  assert.ok(b.calibration);
  quiet(b,1,.1);
  assert.equal(b.calibration,null);
  assert.equal(b.floor,.003);
  assert.equal(b.held,0);
});
test('quiet background and low-level breathing do not fog the mirror',()=>{
  const b=breathState();
  quiet(b,100,.001);
  for(let i=0;i<10;i++){
    quiet(b,50,.007);
    quiet(b,50,.002);
  }
  const loudRoom=breathState();
  quiet(loudRoom,100,.015);
  quiet(loudRoom,150,.018);
});
test('blowing needs 300 ms of continuous sound and stops on release',()=>{
  const b=breathState();
  quiet(b,100,.002);
  quiet(b,15,.04);
  quiet(b,1,.002);
  quiet(b,15,.022);
  assert.equal(b.held,280);
  breathSample(b,.022);
  assert.equal(b.held,300);
  assert.ok(b.strength>0 && b.strength<1);
  breathSample(b,.05);
  assert.equal(b.strength,1);
  quiet(b,1,.002);
  assert.equal(b.held,0);
});
test('short sounds and keystrokes cannot combine into a blow',()=>{
  const b=breathState();
  quiet(b,100,.002);
  for(let i=0;i<8;i++){
    quiet(b,10,.06);
    breathSample(b,.06,true);
    assert.equal(b.held,0);
    assert.equal(b.strength,0);
  }
});
const pointingPen=new Function(rules+';return pointingPen')();
function fingersUp(tips,scale=80,angle=0){
  const point=(x,y)=>({x:300+scale*(x*Math.cos(angle)-y*Math.sin(angle)),
                       y:300+scale*(x*Math.sin(angle)+y*Math.cos(angle))});
  const p=Array.from({length:21},()=>point(0,0));
  p[4]=point(-.3,.8);
  for(const i of [8,12,16,20]){
    const x=(i-12)*.25;
    p[i-3]=point(x,1);
    p[i-2]=point(x,1.4);
    p[i]=point(x,tips.includes(i)?1.85:.95);
  }
  return p;
}
test('only an extended index draws, at different distances and wrist angles',()=>{
  for(const scale of [35,120]) for(const angle of [0,1.1,Math.PI]){
    const p=fingersUp([8],scale,angle);
    assert.equal(handInfo(p).pointing,true);
    assert.equal(handInfo(p).openPalm,false);
    p[4]=p[8];
    assert.equal(handInfo(p).pointing,false);
    for(const tips of [[],[12],[16],[20],[8,12],[8,12,16],[8,12,16,20]]){
      assert.equal(handInfo(fingersUp(tips,scale,angle)).pointing,false);
    }
  }
  assert.equal(handInfo(fingersUp([])).fist,true);
});
test('a stroke follows the index, lifts on pose change and resets after a jump',()=>{
  const point=handInfo(fingersUp([8])), palm=handInfo(fingersUp([8,12,16,20]));
  const pen=pointingPen(null,[palm,point],0,1000);
  assert.deepEqual(pen.target,point.p[8]);
  const next=handInfo(fingersUp([8],80,.1));
  assert.equal(pointingPen(pen,[next],40,1000),pen);
  assert.deepEqual(pen.target,next.p[8]);
  assert.equal(pointingPen(pen,[palm],80,1000),null);
  assert.equal(pointingPen(pen,[],80,1000),null);
  assert.notEqual(pointingPen(pen,[point],350,1000),pen);
  point.p[8].x+=500;
  assert.notEqual(pointingPen(pen,[point],90,1000),pen);
});
test('a relaxed thumb and three extended fingers qualify at different scales and orientations',()=>{
  for(const scale of [30,120]){
    for(const sign of [-1,1]){
      const point=(x,y)=>({x:200+scale*y,y:300+sign*scale*x});
      const p=Array.from({length:21},()=>point(0,0));
      for(const i of [8,12,16,20]){
        const x=(i-12)*.065;
        p[i-3]=point(x,1);
        p[i-2]=point(x,1.4);
        p[i]=point(x,1.85);
      }
      p[4]=point(-.95,.8);
      assert.equal(handInfo(p).openPalm,true);
      p[4]=point(-.12,.84);
      assert.equal(handInfo(p).openPalm,true);
      p[20]=point(.52,.9);
      assert.equal(handInfo(p).openPalm,true);
      p[4]=p[8];
      assert.equal(handInfo(p).openPalm,false);
      p[4]=point(-.12,.84);
      p[16]=point(.26,.9);
      assert.equal(handInfo(p).openPalm,false);
    }
  }
});
const palmStroke=new Function(rules+';return palmStroke')();
function palm(x){
  return {openPalm:true,width:100,p:{0:{x,y:365},9:{x,y:265}}};
}
test('small sweeps clear a broad area without erasing on a stationary hand',()=>{
  const stamps=[];
  const move=(prev,x,t)=>palmStroke(prev,[palm(x)],t,1000,1,(...args)=>stamps.push(args));
  let p=move(null,100,0);
  p=move(p,101,50);
  assert.equal(stamps.length,0);
  p=move(p,103,100);
  assert.equal(p.active,true);
  assert.deepEqual(stamps[0].slice(0,4),[103,300,190,.76]);
  move(p,103,150);
  assert.equal(stamps.length,1);
});
test('tracking gaps preserve movement briefly and large jumps never draw a streak',()=>{
  const stamps=[];
  let p=null;
  function step(hands,t){
    p=palmStroke(p,hands,t,1000,1,x=>stamps.push(x));
  }
  step([palm(100)],0);
  step([],100);
  step([palm(200)],200);
  assert.deepEqual(stamps,[150,200]);
  step([palm(800)],260);
  assert.equal(p.active,false);
  step([],530);
  assert.equal(p,null);
  step([palm(720)],600);
  step([{fist:true}],650);
  assert.equal(p,null);
  assert.deepEqual(stamps,[150,200]);
});
test('one palm stays selected when hand ordering changes',()=>{
  const p=palmStroke(null,[palm(100),palm(340)],0,1000,1,assert.fail);
  const next=palmStroke(p,[palm(340),palm(101)],60,1000,1,assert.fail);
  assert.equal(next.point.x,100);
});
test('mirror has no photo button, export or S shortcut',()=>{
  assert.doesNotMatch(html,/id="save"|savePhoto|toDataURL|toBlob|case ['"]s['"]/);
});
test('heart checks both hands at different scales and excludes pinch and fist',()=>{
  for(const size of [40,200]){
    const [a,b]=[-1,1].map(side=>({size,thumbGap:1,p:{
      9:{x:side*size,y:0},8:{x:side*.1*size,y:-size},4:{x:0,y:0}
    }}));
    assert.ok(heartCenter([a,b]));
    assert.equal(heartCenter([a]),null);
    assert.equal(heartCenter([{...a,fist:true},b]),null);
    assert.equal(heartCenter([a,{...b,thumbGap:.2}]),null);
    b.p[8].y=size;
    assert.equal(heartCenter([a,b]),null);
  }
});
test('heart requires a continuous hold, release and cooldown',()=>{
  const s=heartState();
  const events=[];
  for(let ms=0;ms<=6000;ms+=100){
    const visible=ms!==200 && ms!==1100 && !(ms>=1500 && ms<=1800);
    if(updateHeart(s,visible,ms)) events.push(ms);
  }
  assert.deepEqual(events,[800,2800]);
  const gap=heartState();
  updateHeart(gap,true,10);
  assert.equal(updateHeart(gap,true,600),false);
});
test('artistic time boundaries include both ends',()=>{
  const times=['00:00','04:59','05:00','07:59','08:00','15:59','16:00','17:59','18:00','23:59'];
  assert.deepEqual(times.map(t=>getTimeOfDay(+t.slice(0,2))),
    ['night','night','sunrise','sunrise','daylight','daylight','sunset','sunset','night','night']);
});
test('city time uses the IANA zone, midnight and daylight saving',()=>{
  const date=new Date('2026-07-01T04:00Z');
  assert.equal(cityTime('America/Toronto',date),'00:00');
  assert.equal(cityTime('Asia/Ho_Chi_Minh',date),'11:00');
  assert.equal(cityTime('Europe/Paris',date),'06:00');
  assert.equal(cityTime('America/Toronto',new Date('2026-01-01T04:00Z')),'23:00');
});
test('weather codes, measured precipitation and snow priority',()=>{
  for(const weather_code of [51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,97,99]){
    assert.equal(classifyWeather({weather_code}),'rain');
    assert.equal(classifyWeather({weather_code,snowfall:.1}),'snow');
  }
  for(const weather_code of [71,73,75,77,85,86]){
    assert.equal(classifyWeather({weather_code,rain:.1}),'snow');
  }
  for(const weather_code of [0,1,2,3,45,48]) assert.equal(classifyWeather({weather_code}),'clear');
  assert.equal(classifyWeather({rain:.01}),'rain');
  assert.equal(classifyWeather({showers:.01}),'rain');
});
test('API validation rejects bad data and accepts zero readings',()=>{
  const city={name:'Montréal',latitude:45.5,longitude:-73.5,timezone:'America/Toronto'};
  assert.deepEqual(parseCities({results:[city,null,{...city,latitude:100},{...city,timezone:'Invalid'}]}),[city]);
  assert.deepEqual(parseCities({}),[]);
  assert.throws(()=>parseCities({results:2}));
  const current={temperature_2m:0,weather_code:0,rain:0,showers:0,snowfall:0};
  const data={timezone:'UTC',current};
  assert.equal(parseWeather(data),current);
  for(const bad of [null,{},current,{...data,timezone:'oops'},{...data,current:{...current,rain:null}}]){
    assert.throws(()=>parseWeather(bad));
  }
});

