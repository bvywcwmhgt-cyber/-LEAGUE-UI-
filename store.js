const KEY = 'league_tablet_ui_v1';

export function db(){
  const raw = localStorage.getItem(KEY);
  return raw ? JSON.parse(raw) : { leagues: [] };
}
export function saveDB(next){
  const data = next ?? db();
  localStorage.setItem(KEY, JSON.stringify(data));
}
export function uid(prefix='id_'){
  return prefix + Math.random().toString(16).slice(2) + Date.now().toString(16);
}

export function normalizePlayerId(v){
  return (v||'').replace(/\D/g,'').slice(0,13);
}
export function formatPlayerId(v){
  const d = normalizePlayerId(v);
  if(!d) return '';
  const a=d.slice(0,4), b=d.slice(4,7), c=d.slice(7,10), e=d.slice(10,13);
  let out=a;
  if(b) out+='-'+b;
  if(c) out+='-'+c;
  if(e) out+='-'+e;
  return out;
}

export function placeholderLogo(seed){
  const s = (seed||'X').slice(0,2).toUpperCase();
  const bg = hashColor(seed||'X');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">
    <defs><linearGradient id="g" x1="0" x2="1"><stop stop-color="${bg}" /><stop offset="1" stop-color="#111827"/></linearGradient></defs>
    <rect rx="14" ry="14" width="64" height="64" fill="url(#g)"/>
    <text x="50%" y="55%" text-anchor="middle" font-size="26" fill="white" font-family="Rajdhani, sans-serif" font-weight="700">${s}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function hashColor(str){
  let h=0;
  for(let i=0;i<str.length;i++) h=(h*31 + str.charCodeAt(i))>>>0;
  const r=80+(h%120), g=60+((h>>8)%120), b=90+((h>>16)%120);
  return `rgb(${r},${g},${b})`;
}

export function ensureSeed(){
  const data = db();
  if(data.leagues?.length) return;

  const league = {
    id: uid('l_'),
    name: 'Alliance League',
    comment: 'タブレット用 順位表UI（リーグ戦）',
    emblem: '',
    teams: Array.from({length:10}).map((_,i)=>({
      id: uid('t_'),
      name: `Team${i+1}`,
      comment: '',
      emblem: '',
      players: [],
    })),
    news: [{ id: uid('n_'), text:'ようこそ！右上「管理」から編集できます。', createdAt: Date.now() }],
    seasons: [],
    activeSeasonId: null,
  };

  const season = {
    id: uid('s_'),
    name: 'Season 1',
    createdAt: Date.now(),
    divisions: [{ id: uid('d_'), name:'Division 1', emblem:'', teamIds: league.teams.map(t=>t.id) }],
    matches: [],
    extraMatches: [],
    rankBands: [],
    standingSnapshots: {},
  };

  season.rankBands.push(
    { id: uid('b_'), divisionId: season.divisions[0].id, name:'優勝', from:1, to:1, color:'#ffd54a' },
    { id: uid('b_'), divisionId: season.divisions[0].id, name:'入れ替え戦', from:8, to:8, color:'#ffb84a' },
    { id: uid('b_'), divisionId: season.divisions[0].id, name:'降格', from:9, to:10, color:'#ff5b6b' },
  );

  league.seasons.push(season);
  league.activeSeasonId = season.id;

  saveDB({ leagues:[league] });
}
