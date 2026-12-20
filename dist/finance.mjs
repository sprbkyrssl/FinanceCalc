export const CATEGORIES={income:['Зарплата','Подработка','Подарки','Проценты','Другие доходы'],expense:['Продукты','Транспорт','Жильё','Кафе и доставка','Покупки','Здоровье','Связь и подписки','Развлечения','Кредиты','Образование','Другое']};
export const COLORS=['#c1f47b','#83cfaa','#e7b47a','#86b9d8','#b5a0e0','#e895a3','#93a5a0','#d4d995','#697fba','#d9ab82','#b8c4bd'];
export const ACCOUNT_TYPES=['Карта','Наличные','Депозит','Счёт','Другое'];
export const dateISO=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const monthISO=(d=new Date())=>dateISO(d).slice(0,7);
export function shiftMonth(month,delta){const [y,m]=month.split('-').map(Number);return monthISO(new Date(y,m-1+delta,1));}
export function shiftDate(date,days){const [y,m,d]=date.split('-').map(Number);return dateISO(new Date(y,m-1,d+days))}
export function monthDate(month,day){const [y,m]=month.split('-').map(Number);return dateISO(new Date(y,m-1,Math.min(day,new Date(y,m,0).getDate())))}
export function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;}
export const fresh=()=>({version:1,accounts:[],transactions:[],goals:[],loans:[],budgets:{},forecast:null});
export function cents(v){const s=String(v).trim().replace(',','.');if(!/^-?\d+(\.\d{1,2})?$/.test(s))throw Error('Укажите сумму числом, до двух знаков после запятой.');const negative=s.startsWith('-');const [a,b='']=s.replace('-','').split('.');const n=(Number(a)*100+Number(b.padEnd(2,'0')))*(negative?-1:1);if(!Number.isSafeInteger(n)||Math.abs(n)>100000000000)throw Error('Сумма слишком большая.');return n;}
export const units=n=>n/100;
export const fmt=n=>new Intl.NumberFormat('ru-KZ',{maximumFractionDigits:2,minimumFractionDigits:0}).format(n/100)+' ₸';
export const pct=n=>Math.round(n*100);
export const id=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2);
export function accountBalance(state,a){return state.transactions.reduce((v,t)=>v+(t.type==='income'&&t.account===a.id?t.amount:t.type==='expense'&&t.account===a.id?-t.amount:t.type==='transfer'?(t.to===a.id?t.amount:0)-(t.account===a.id?t.amount:0):0),a.opening);}
export const totalBalance=s=>s.accounts.reduce((v,a)=>v+accountBalance(s,a),0);
export const loanRemaining=(s,l)=>l.opening-s.transactions.filter(t=>t.loanId===l.id).reduce((n,t)=>n+t.principal,0);
export function loanDue(s,l){return [...s.transactions].filter(t=>t.loanId===l.id).sort((a,b)=>b.date.localeCompare(a.date)||s.transactions.indexOf(b)-s.transactions.indexOf(a))[0]?.nextDue??l.due;}
export const totalDebt=s=>s.loans.reduce((n,l)=>n+loanRemaining(s,l),0);
export const netWorth=s=>totalBalance(s)-totalDebt(s);
export function totals(s,month){const tx=s.transactions.filter(t=>t.date.startsWith(month));return {income:tx.filter(t=>t.type==='income').reduce((n,t)=>n+t.amount,0),expense:tx.filter(t=>t.type==='expense').reduce((n,t)=>n+t.amount,0)};}
export function categoryTotals(s,month){const sums={};for(const t of s.transactions)if(t.type==='expense'&&t.date.startsWith(month))sums[t.category]=(sums[t.category]??0)+t.amount;return Object.entries(sums).sort((a,b)=>b[1]-a[1]);}
export function forecastDefaults(s,today=dateISO()){
 const current=today.slice(0,7);
 const previous=Array.from({length:3},(_,i)=>shiftMonth(current,-i-1)).filter(m=>s.transactions.some(t=>t.date.slice(0,7)===m&&t.type!=='transfer'));
 const months=previous.length?previous:[current];const sum=months.map(m=>totals(s,m)).reduce((a,b)=>({income:a.income+b.income,expense:a.expense+b.expense}),{income:0,expense:0});
 return {income:Math.round(sum.income/months.length),expense:Math.round(sum.expense/months.length),label:previous.length?'Среднее за '+previous.length+' прош. мес. с операциями':'За текущий неполный месяц — уточните вручную'};
}
export function forecast(s,assumption=forecastDefaults(s)){return [1,3,6,12].map(months=>({months,amount:totalBalance(s)+(assumption.income-assumption.expense)*months}));}
const str=(v,max=100)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const money=v=>Number.isSafeInteger(v)&&Math.abs(v)<=100000000000;
const require=(condition,message)=>{if(!condition)throw Error(message)};
export function validate(s){
 require(s&&s.version===1,'Неподдерживаемая версия данных.');
 for(const key of ['accounts','transactions','goals','loans'])require(Array.isArray(s[key])&&s[key].length<=5000,'Некорректный список: '+key);
 for(const key of ['accounts','transactions','goals','loans'])require(new Set(s[key].map(e=>e?.id)).size===s[key].length&&s[key].every(e=>str(e?.id,100)),'Повторяющиеся или неверные идентификаторы.');
 const accounts=new Set(s.accounts.map(a=>a.id)),loans=new Set(s.loans.map(l=>l.id));
 for(const a of s.accounts)require(str(a.name)&&ACCOUNT_TYPES.includes(a.kind)&&money(a.opening),'Некорректный счёт.');
 for(const g of s.goals)require(str(g.name)&&money(g.target)&&g.target>0&&money(g.saved)&&g.saved>=0&&(!g.date||validDate(g.date)),'Некорректная цель.');
 for(const l of s.loans)require(str(l.name)&&money(l.opening)&&l.opening>=0&&money(l.monthly)&&l.monthly>=0&&validDate(l.due),'Некорректный кредит.');
 for(const t of s.transactions){
  require(['income','expense','transfer'].includes(t.type)&&accounts.has(t.account)&&money(t.amount)&&t.amount>0&&validDate(t.date)&&typeof t.note==='string'&&t.note.length<=200,'Некорректная операция.');
  if(t.type==='transfer')require(accounts.has(t.to)&&t.account!==t.to&&!t.loanId,'Некорректный перевод.');
  else require(CATEGORIES[t.type].includes(t.category),'Некорректная категория.');
  if(t.loanId)require(t.type==='expense'&&t.category==='Кредиты'&&loans.has(t.loanId)&&money(t.principal)&&t.principal>=0&&t.principal<=t.amount&&validDate(t.nextDue),'Некорректный платёж по кредиту.');
 }
 for(const l of s.loans)require(loanRemaining(s,l)>=0,'Погашенная сумма больше первоначального долга.');
 require(s.budgets&&typeof s.budgets==='object'&&!Array.isArray(s.budgets)&&Object.entries(s.budgets).every(([k,v])=>CATEGORIES.expense.includes(k)&&money(v)&&v>0),'Некорректные лимиты.');
 require(s.forecast===null||(s.forecast&&money(s.forecast.income)&&s.forecast.income>=0&&money(s.forecast.expense)&&s.forecast.expense>=0),'Некорректные параметры прогноза.');
 return s;
}
export function sample(today=dateISO()){
 const s=fresh(),m=today.slice(0,7),day=Number(today.slice(8));const d=n=>monthDate(m,Math.min(day,n));
 s.accounts=[{id:'kaspi',name:'Kaspi Gold',kind:'Карта',opening:17800000},{id:'cash',name:'Наличные',kind:'Наличные',opening:3500000},{id:'deposit',name:'Депозит',kind:'Депозит',opening:32000000}];
 const add=(type,amount,category,date,account='kaspi',note='')=>s.transactions.push({id:id(),type,amount:amount*100,category,date,account,note});
 for(let i=1;i<=5;i++){const q=shiftMonth(m,-i);add('income',380000+i*2500,'Зарплата',monthDate(q,5));add('expense',155000+i*9000,'Жильё',monthDate(q,8));add('expense',55000+i*4200,'Продукты',monthDate(q,15));add('expense',32000+i*2000,'Транспорт',monthDate(q,22));}
 add('income',385000,'Зарплата',d(5));add('income',35000,'Подработка',d(11));
 add('expense',98000,'Жильё',d(6),'kaspi','Аренда');add('expense',18500,'Продукты',d(18),'kaspi','Супермаркет');add('expense',8200,'Транспорт',d(19),'cash','Такси');add('expense',6400,'Кафе и доставка',d(20),'kaspi','Обед');add('expense',24000,'Покупки',d(15),'kaspi','Одежда');add('expense',4990,'Связь и подписки',d(12),'kaspi','Интернет');add('expense',21000,'Продукты',d(10),'kaspi','Продукты');add('expense',32000,'Кредиты',d(9),'kaspi','Ежемесячный платёж');add('expense',11500,'Здоровье',d(14),'kaspi','Аптека');
 s.transactions.push({id:id(),type:'transfer',amount:6000000,account:'kaspi',to:'deposit',note:'Пополнение депозита',date:d(12)});
 s.goals=[{id:'goal1',name:'Новый ноутбук',target:60000000,saved:21000000,date:monthDate(shiftMonth(m,6),20)},{id:'goal2',name:'Финансовая подушка',target:100000000,saved:38000000,date:''}];
 s.loans=[{id:'loan1',name:'Рассрочка',opening:19200000,monthly:3200000,due:shiftDate(today,5)}];
 s.budgets={'Продукты':6500000,'Транспорт':4000000,'Кафе и доставка':3500000};
 return validate(s);
}
