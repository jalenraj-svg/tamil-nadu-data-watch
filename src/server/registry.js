// Register of every source: official or third-party, licence, access rules, reliability. The only place for source names.
// The key equals records.origin and record_sources.origin. trust: 3 official, 2 known archive or index, 1 anything else.
// hosts: addresses that belong to the source; a host also covers the names below it.
const SOURCES={
  portal:{name:'Government of Tamil Nadu portal',nameTa:'தமிழ்நாடு அரசு இணையதளம்',url:GO_DEPTS,hosts:['tn.gov.in'],type:'official',licence:'Not recorded',access:'Public pages, read slowly',trust:3,status:'active',note:'Orders, letters, Acts and policy documents. Often slow or timing out.'},
  gazette:{name:'Tamil Nadu Government Gazette',nameTa:'தமிழ்நாடு அரசிதழ்',url:'https://stationeryprinting.tn.gov.in/',hosts:['stationeryprinting.tn.gov.in'],type:'official',licence:'Not recorded',access:'Public pages, read slowly',trust:3,status:'active',note:'Extraordinary and ordinary issues since 2008, and the orders they cite.'},
  tnpcb:{name:'Tamil Nadu Pollution Control Board',nameTa:'தமிழ்நாடு மாசுக் கட்டுப்பாட்டு வாரியம்',url:SITES.tnpcb,hosts:['tnpcb.gov.in'],type:'official',licence:'Not recorded',access:'Public page, read weekly',trust:3,status:'active',note:'Orders listed by the Board.'},
  dte:{name:'Directorate of Technical Education',nameTa:'தொழில்நுட்பக் கல்வி இயக்ககம்',url:SITES.dte,hosts:['dte.tn.gov.in'],type:'official',licence:'Not recorded',access:'Public page, read weekly',trust:3,status:'active',note:'Many entries give only a year.'},
  cma:{name:'Directorate of Municipal Administration',nameTa:'நகராட்சி நிர்வாக இயக்குநரகம்',url:SITES.cma,hosts:['tnurbantree.tn.gov.in'],type:'official',licence:'Not recorded',access:'Public page, read weekly',trust:3,status:'active',note:'The listed date is often the upload date; only a date in the order number is used.'},
  index:{name:'Tamil Nadu Data (order index)',nameTa:'Tamil Nadu Data (அரசாணைப் பட்டியல்)',url:'https://www.tamilnadudata.org/government/government-orders/',hosts:['tamilnadudata.org'],type:'third',licence:'Not recorded',access:'No longer read',trust:2,status:'active',note:'A few early entries remain until the official list shows them. Each links to the official file.'},
  contributor:{name:'Contributors, from official sites',nameTa:'பங்களிப்பாளர்கள் (அதிகாரப்பூர்வ தளங்களிலிருந்து)',url:'https://tamil-nadu-data-watch.tndatawatch.workers.dev/?view=sources',hosts:['gov.in','nic.in'],type:'third',licence:'As on each official site',access:'Collected by volunteers’ assistants from public official pages',trust:2,status:'active',note:'Each entry links to the official document and stays unverified until it is compared with it.'},
  reclaim:{name:'Reclaim Chennai tender archive',nameTa:'Reclaim Chennai ஒப்பந்தப்புள்ளிக் காப்பகம்',url:'https://tenders.reclaimchennai.city/',hosts:['reclaim.city','reclaimchennai.city'],type:'third',licence:'See the archive’s usage policy',access:'Public search service, searched on request',trust:2,status:'active',note:'Independent copy of the official tender portal, for tenders and awards since 2010.'}
};
// A source missing from the register is never treated as official.
const trustOf=origin=>Object.hasOwn(SOURCES,origin||'')?SOURCES[origin].trust:1,isThird=r=>trustOf(r.origin)<3;
const onHost=(url,hosts)=>{try{const u=new URL(url),h=u.hostname;return /^https?:$/.test(u.protocol)&&hosts.some(x=>h===x||h.endsWith('.'+x))}catch{return false}};
const officialLink=url=>onHost(url,Object.values(SOURCES).filter(s=>s.type==='official').flatMap(s=>s.hosts||[]));
// What readers may see of the register.
const sourceList=()=>Object.entries(SOURCES).map(([id,{name,nameTa,url,type,licence,access,status,note}])=>({id,name,nameTa,url,type,licence,access,status,note}));
