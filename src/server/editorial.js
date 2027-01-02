// The one list of work that conventional code cannot finish: texts that the free reader could not settle, pictures that are missing, and faults that
// need a person. Everything else never reaches a model. Made every six hours from what is stored; an empty list means there is nothing to do.
// A task leaves the list by itself once its reviewed note carries the record's present content hash, or its picture is in the index.
const EDITORIAL=1,TEXT_TASKS=10,RECORD_PICTURES=5,SCENE_PICTURES=10;
const pictureIndex=async env=>{try{return JSON.parse(await readAsset(env,'/images/index.json'))}catch{return null}};
async function textTasks(env,list,priority){
  const files=new Map(list.map(x=>[x.id,x])),first=new Set(priority.map(r=>r.id));
  const {results}=await env.DB.prepare("SELECT * FROM records WHERE id IN (SELECT value FROM json_each(?1)) AND same_as IS NULL AND (date>=?2 OR id IN (SELECT value FROM json_each(?3))) AND (json_extract(extra,'$.story.none') IS NOT NULL OR json_extract(extra,'$.check.s')='conflict' AND coalesce(json_extract(extra,'$.check.stale'),0)<>1) ORDER BY date DESC LIMIT 200").bind(JSON.stringify([...files.keys()]),daysAgo(120),JSON.stringify([...first])).all();
  const tasks=[];for(const r of results){const x=JSON.parse(r.extra||'{}'),s=shape(r,false,false),f=files.get(r.id),conflict=x.check?.s==='conflict'&&!settledNumber({c:JSON.stringify(x.check),person:x.review?.data?.docRef||x.docRef,date:r.date});
    if(x.review?.rev===s.rev||namesPerson(s)||orderKind(s)||!conflict&&(!x.story?.none||x.story.none==='too little text'))continue;
    tasks.push({id:r.id,hash:s.rev,action:conflict?'settle_conflict':'summarise',level:conflict?'strong':'economical',title:r.title,ref:r.ref,date:r.date,department:r.dept,source:r.source,text:'/read/'+f.file,text_hash:f.hash,
      verified:r.amount!=null&&!r.amb?{amount_inr:r.amount,amount_kind:s.amountKind||'stated in the document'}:{},why:conflict?{differs:Object.entries(x.check.f||{}).filter(([,v])=>v==='differs').map(([k])=>k),document:{ref:x.check.docRef,date:x.check.docDate}}:x.story.none,picture:pictureScene(s)?'scene:'+pictureScene(s):'topic:'+topicOf(s)[0]})}
  return tasks.sort((a,b)=>first.has(b.id)-first.has(a.id)||b.date.localeCompare(a.date))}
// A record gets its own drawing only when it ranks among the important ones and no shared picture of its kind of work exists.
const recordPictures=(index,priority)=>priority.filter(r=>r.ref&&r.date&&r.source&&!namesPerson(r)&&!orderKind(r)&&!pictureScene(r)&&index.records?.[r.id]?.rev!==revision(r)).map(r=>{const file=r.id.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,90);
  return {id:r.id,hash:revision(r),subject:r.shortTitle||r.title,official_subject:r.title,department:r.department,facts:(r.facts||[]).slice(0,5).map(f=>f.en),now:'topic:'+topicOf(r)[0],path:'/images/records/'+file+'.webp',alt_text:'English and Tamil'}});
const scenePictures=index=>SCENES_TO_DRAW.filter(s=>!index.scenes?.[s.id]).map(s=>({...s,path:'/images/scenes/'+s.id+'.webp'}));
JOBS.editorial=async function(env,j){
  const index=await pictureIndex(env),read=JSON.parse(await readAsset(env,'/read/index.json')||'[]'),priority=(await readCache(env,'priority'))?.data?.results||[],health=(await readCache(env,'health'))?.data;
  const texts=await textTasks(env,read,priority),scenes=index?scenePictures(index):[],records=index?recordPictures(index,priority):[];
  // Only what has not put itself right within a day is worth a person's time.
  const stuck=(await env.DB.prepare("SELECT name,done_at,substr(error,1,160) error FROM jobs WHERE error IS NOT NULL AND error<>?1 AND (done_at IS NULL OR done_at<?2) AND tries>=3 AND kind NOT IN ('reach') ORDER BY name LIMIT 20").bind(RUNNING,later(-DAY)).all()).results;
  const usage=budgetState((await readCache(env,'usage'))?.data,(await readCache(env,'writes'))?.data?.size||0),attention=[];
  if(stuck.length)attention.push({what:'lists_failing',count:stuck.length,lists:stuck});
  if(health?.backup&&!health.backup.ok)attention.push({what:'backup'});
  if(health?.corrections?.unresolved)attention.push({what:'corrections',count:health.corrections.unresolved});
  if(health?.possible_duplicates)attention.push({what:'possible_duplicates',count:health.possible_duplicates});
  if(usage.level)attention.push({what:'budget',level:LEVELS[usage.level-1]*100,expected_percent:usage.expected});
  // Work done without a paid model: the free reader's daily allowance, and lists or records that were found unchanged and left alone.
  const note=(await env.DB.prepare("SELECT note FROM jobs WHERE name='read:orders'").first())?.note,reader=note?JSON.parse(note):null,today=await env.DB.prepare('SELECT * FROM daily ORDER BY day DESC LIMIT 1').first();
  const work={free_reader:reader&&{day:reader.day,units:reader.units,limit:READ_UNITS,summaries:reader.made,unsettled:reader.none},latest_day:today||null};
  const data={version:EDITORIAL,work,rules:'automation/README.md',attention,texts:{waiting:texts.length,tasks:texts.slice(0,TEXT_TASKS)},pictures:{scenes:{waiting:scenes.length,limit:SCENE_PICTURES,tasks:scenes.slice(0,SCENE_PICTURES)},records:{waiting:records.length,limit:RECORD_PICTURES,tasks:records.slice(0,RECORD_PICTURES)}}};
  await writeCache(env,'editorial',data);
  return {bytes:300000,writes:1,listed:texts.length+scenes.length+records.length,stored:attention.length,due:later(6*HOUR)}};
