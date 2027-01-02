// Pictures for paperwork and services: each match rule has a title it must take and one it must leave.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared} from '../scripts/assemble.mjs';
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob});vm.runInContext(shared()+';globalThis.t={sceneOf,subjectSceneOf,pictureScene,SCENES,cardIllustration}',c);
const {sceneOf,subjectSceneOf,pictureScene,SCENES,cardIllustration}=c.t,subjects=SCENES.filter(x=>x[2]);
// id: [title it takes, title it leaves]
const CASES={
 'certificate-lost':['Loss of certificates of educational officers','Issue of community certificates'],
 'railway-electrification':['Energisation of overhead equipment between two stations','Energisation of new pump sets'],
 'insolvency-papers':['Judicial notifications: insolvency petitions','Approval of the planning development programme'],
 'professional-register':['Supplementary register of the Tamil Nadu Medical Council','Removal of names of inactive societies'],
 'university-governance':['Members elected to the academic council by the senate','Construction of a university library'],
 'blood-donation':['Tentative voluntary blood donation camp schedule','Blood pressure screening'],
 'document-registration':['Notification under the Indian Stamp Act','Cancellation of registration of clubs'],
 'health-insurance':['Chief Minister health insurance scheme','Payment to the insurer of vehicles'],
 'land-acquisition-survey':['Acquisition of lands in Cheyyur taluk','Acquisition of fishing vessels'],
 'town-plan-variation':['Variation to the approved master plan for a local planning area','Preparation of an annual action plan'],
 'labour-tribunal':['Jurisdiction of labour courts under the Industrial Disputes Act','Basketball court lighting'],
 'prohibition-excise':['Notification under the Tamil Nadu Prohibition Act','Home, Prohibition and Excise Department notification'],
 'consumer-rights':['Notification under the Consumer Protection Act','Co-operation, Food and Consumer Protection Department notification'],
 'electricity-tariff':['Tamil Nadu Electricity Regulatory Commission notification','Electricity to the new campus'],
 'transmission-towers':['Erection of transmission lines by the general construction circle','Disease transmission study'],
 'port-operations':['Chennai Port Trust stevedores regulations','Highways and Minor Ports Department notification'],
 'commercial-tax':['Amendment to the Goods and Services Tax Act','Commercial Taxes and Registration Department notification'],
 'courtroom':['Constitution of an additional district court at Arakkonam','Kabaddi court at the village'],
 'legal-aid':['State Legal Services Authority notification','Legal opinion on a claim'],
 'audit-report':['Compliance audit report of the Comptroller and Auditor General','Energy audit of pumps'],
 'skill-training':['Skill training for rural youth','Labour Welfare and Skill Development Department notification'],
 'examinations':['Syllabus for the competitive examination','Medical examination of pilgrims'],
 'local-elections':['Casual elections to local bodies','Selection of beneficiaries'],
 'panchayat-meeting':['Notification under the Tamil Nadu Panchayats Act','Panchayat union office notice'],
 'legislature':['Prorogation of the Tamil Nadu Legislative Assembly','Announcement made in the Legislative Assembly on libraries funding'],
 'religious-endowment-records':['Tamil Nadu Wakf Board notification','Tamil Development, Religious Endowment and Information Department notification'],
 'loan-interest-support':['Interest subvention on crop loans','Interest earned on deposits'],
 'price-support-procurement':['Procurement of copra under the price support scheme','Procurement of chairs'],
 'cooperative-society':['Notification under the Tamil Nadu Co-operative Societies Act','Department of Co-operation circular'],
 'labour-welfare':['Fixation of minimum wages','Welfare of fishermen'],
 'employment-services':['Mega private job fair','Placement of orders with a firm'],
 'pension-assistance':['Amendment to the Ulema pension scheme','Suspension of a licence'],
 'scholarship':['Post-Matric scholarship for students','Scholars conference'],
 'differently-abled-support':['International Day of Persons with Disabilities','Disabled vehicles removal'],
 'disease-control':['Meeting on dengue prevention measures','Cotton disorder study'],
 'food-safety':['Food safety standards notification','Food supply to guests'],
 'disaster-relief':['Drought relief allocation for districts','Revenue and Disaster Management Department notification'],
 'child-protection':['District child protection unit meeting','Child care scheme'],
 'senior-citizen-care':['Old age homes for senior citizens','Seniority list'],
 'ex-servicemen':['Grievance day for ex-servicemen','Grant to Sainik School'],
 'non-resident-welfare':['Non-resident Tamil welfare board','Non-resident tax payers'],
 'youth-adventure':['National Service Scheme camp','Youth hostel tariff'],
 'tribal-welfare':['Scheduled Tribes commission notification','Adi Dravidar and Tribal Welfare Department notification'],
 'women-enterprise':['Awards for successful self help groups','Social Welfare and Women Empowerment Department notification'],
 'handloom':['Weavers support programme','Handlooms, Handicrafts, Textiles and Khadi Department notification'],
 'sericulture':['Sericulture scheme for silk worm rearing','Silk sarees distribution'],
 'industrial-estate':['SIDCO industrial plots','Micro, Small and Medium Enterprises Department notification'],
 'investment-agreement':['Global investors meet','Memorandum to officials'],
 'organic-millets':['Natural farming mission','Organic waste collection'],
 'horticulture-crops':['Banana cultivation support','Flower decoration'],
 'crop-protection':['Fertiliser control order','Tender for bird netting by Pest Control of India'],
 'pollution-control':['Pollution Control Board regulation','Population control'],
 'climate-action':['State climate change mission','Environment, Forest and Climate Change Department notification'],
 'information-technology':['e-Governance agency notification','Digital clock'],
 'grievance-camp':['People grievance day meeting','Meeting of officials'],
 'motor-vehicle-permits':['Amendment to the Motor Vehicles Taxation Act','Purchase of motor vehicles'],
 'museum-archaeology':['Indian Treasure Trove Act notification','Excavation of earth'],
 'tamil-culture':['Applications invited for senior Tamil scholars','Tamil Nadu boundaries'],
 'land-records':['Grant of housing patta','Land use study'],
 'donation-trust':['Acceptance of donation to a public body','Endowment lecture'],
 'census-survey':['Second phase of the population census','Senses study'],
 'public-holiday-calendar':['Public holidays under the Negotiable Instruments Act','Holiday special trains'],
 'panchayat-finance-audit':['Constitution of the Sixteenth Finance Commission','Finance Department circular'],
 'budget-demand':['Demands for grants for the year','Budget speech announcement'],
 'awards-recognition':['State award for the girl child','Award of contract to a firm'],
 'bill-and-act':['The Tamil Nadu Repealing Act, 2026','Payment of electricity bill'],
};
assert.deepEqual(Object.keys(CASES).sort(),Array.from(subjects,x=>x[0]).sort(),'every subject rule has a case');
for(const [id,rx] of subjects){const [yes,no]=CASES[id];assert.equal(subjectSceneOf({title:yes}),id,id+': '+yes);assert.ok(!rx.test(no),id+' must not match: '+no)}
// Kinds of work come first; staff, court, named-person and tender records get no subject picture.
assert.equal(pictureScene({title:'Construction of a new library building under the Public Libraries Act, 1948'}),'library');
for(const title of ['Court case against the pension order','Recruitment of case workers, child protection unit','Transfer and posting of labour welfare officers','Pension to Thiru. Kumar'])assert.equal(subjectSceneOf({title}),null,title);
assert.equal(subjectSceneOf({title:'Audit report',tender_id:'t1'}),null);
assert.equal(sceneOf({title:'Land acquisition for a new road'}),null,'no work-site picture for a land notice');
assert.equal(subjectSceneOf({title:'Land acquisition for a new road'}),'land-acquisition-survey');
// A Gazette heading that lists unrelated notices gets none; an Act beside one subject is fine.
assert.equal(subjectSceneOf({title:'Ordinary Gazette issue 1 · Indian Stamp Act - Wakf Act'}),null);
assert.equal(subjectSceneOf({title:'Ordinary Gazette issue 1 · Tamil Nadu Co-operative Societies Act, 1983'}),'cooperative-society');
// The existing safety rules still hold: loss subjects show no scene, and nothing changes until a picture exists.
const pic=p=>({path:p}),road=pic('/images/topics/road.webp'),list={topics:{road},scenes:{'disaster-relief':pic('/images/scenes/disaster-relief.webp'),'land-acquisition-survey':pic('/images/scenes/land-acquisition-survey.webp')}};
assert.equal(cardIllustration({topics:{},scenes:list.scenes},{id:'a',title:'Drought relief allocation'}),null);
assert.equal(cardIllustration(list,{id:'a',title:'Acquisition of lands for the highway'}).path,'/images/scenes/land-acquisition-survey.webp');
assert.equal(cardIllustration({topics:{road},scenes:{}},{id:'a',title:'Acquisition of lands for the highway'}).path,road.path);
// The proposal list, the drawing table and the site rules say the same.
const proposals=JSON.parse(fs.readFileSync('automation/scene-proposals.json','utf8')).scenes,table=fs.readFileSync('automation/SCENES.md','utf8');
assert.deepEqual(proposals.map(x=>x.id).sort(),Array.from(subjects,x=>x[0]).sort());
for(const x of proposals){assert.equal(x.path,'/images/scenes/'+x.id+'.webp');assert.equal(x.match,subjects.find(s=>s[0]===x.id)[1].source.replace(/\\\//g,'/'),x.id);
  assert.ok(table.includes('| '+x.id+' | '+x.prompt+' | '+x.path+' | '+x.alt_en+' | '+x.alt_ta+' |'),x.id+' row')}
console.log('Subject picture checks passed: '+subjects.length);

// A rule starts at the start of a word. These subjects were once given a picture from inside a word.
for(const [title,wrong] of [['Release of Rs.20 lakh to the State Haj Committee','lease-auction'],['Rupees Nine crore Forty two thousand only','mining-quarry'],['Award of the Home Guards Medal','food-supplies'],['New revenue circle with headquarters at Vanapuram','staff-quarters'],['Electrical Contractors Industrial Co-operative Society','farm-equipment'],['Unconditional and irrevocable guarantee','power-lines'],['Arcot Panchayat Union matter','furniture']])
  assert.notEqual(pictureScene({title}),wrong,title);
assert.equal(pictureScene({title:'Lease of government land by public auction'}),'lease-auction');
console.log('Word start checks passed');

// Words that only look like goods or works.
for(const title of ['Market Borrowing Programme - Sale of Tamil Nadu Government Stock by Auction','Provision of insurance cover','Persons with Benchmark Disability','Prospectus for Indian Medicine and Homoeopathy','Aviation Turbine Fuel tax','Uniformed Services Recruitment Board','Single Window Portal','Price support for mango pulp'])assert.equal(sceneOf({title}),null,title);
for(const [title,id] of [['Purchase of medicines','medicines'],['Supply of desks and benches','furniture'],['Auction of cashew trees','lease-auction'],['Supply of uniforms','uniforms-textiles']])assert.equal(sceneOf({title}),id,title);
{ const h=vm.runInContext('cardHeadline',c);assert.equal(h('Policy note 2026–27, Animal Husbandry Department'),'Policy note 2026–27, Animal Husbandry Department');assert.equal(h('Construction of bridge at Salem – Administrative sanction – Orders issued'),'Construction of bridge at Salem'); }

// Found on real orders: a name, a course, an occasion or an ordinary phrase is not the work itself.
{const pic=vm.runInContext('pictureScene',c);for(const [title,not] of [['Construction of building to Centre of Excellence at Government Arignar Anna Memorial Cancer Hospital','memorial'],['Public Services – Educational Qualification – B.F.A., Traditional Painting awarded by the University equivalent to B.F.A.','painting'],['Tamil Nadu Value Added Tax Act, 2006 - Exemption of registration for the dealers of retail outlets of petrol and diesel','vehicle-spares'],['Extension of time limit for examination of demands for internal reservation','examinations'],['Regulation of Collection of Fee) Act 2009 - Fee Determination Committee - Nomination of Chairperson','lease-auction'],['Training to mechanics in the maintenance of Electric Vehicles Batteries','generator-ups'],['Tamil Nadu Battery Energy Storage Systems Policy, 2026','generator-ups'],['Development Corporation Limited under the companies Act 2013 - Approval of Memorandum','insolvency-papers'],['Demand for Grants Announcement 2026-2027 – Enhancement of the monthly financial assistance to Border Guards','budget-demand'],['Director of Public Health and Preventive Medicine – Constitution of Merger Committee','medicines'],['Implementation of Drug-free Tamil Nadu School Initiative','medicines'],['Purchase of 14 New Buses for the use of Colleges of Nursing and Schools of Nursing','new-school'],['Stationery and Printing Department – Mandating the use of Aadhaar Authentication','printing']])assert.notEqual(pic({title}),not,title);
for(const [title,id] of [['Construction of memorial for the freedom fighter','memorial'],['Painting of school walls','painting'],['Supply of batteries for UPS','generator-ups'],['Supply of fuel for vehicles','vehicle-spares'],['Supply of stationery','printing'],['Construction of new school building','new-school']])assert.equal(pic({title}),id,title)}
