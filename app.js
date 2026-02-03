import { el, cls } from './ui.js';
import { db, saveDB, uid, ensureSeed, normalizePlayerId, formatPlayerId, placeholderLogo } from './store.js';
import { computeStandings, generateLeagueSchedule } from './logic.js';

ensureSeed();

const state = {
  leagueId: db().leagues[0]?.id ?? null,
  seasonId: null,
  divisionId: null,
  tab: 'standings', // standings | fixtures | clubs | news
  adminOpen: false,
  drawerTeamId: null,
};

function data(){ return db(); }
function league(){ return data().leagues.find(l=>l.id===state.leagueId) ?? data().leagues[0] ?? null; }
function activeSeason(l){
  const sid = l.activeSeasonId ?? l.seasons[0]?.id ?? null;
  state.seasonId = sid;
  return l.seasons.find(s=>s.id===sid) ?? null;
}
function activeDivision(s){
  if(!state.divisionId) state.divisionId = s.divisions[0]?.id ?? null;
  return s.divisions.find(d=>d.id===state.divisionId) ?? s.divisions[0] ?? null;
}

function toast(msg){
  const old = document.querySelector('.toast');
  if(old) old.remove();
  const t = el('div',{class:'toast',textContent:msg});
  document.body.appendChild(t);
  setTimeout(()=>t.remove(), 1600);
}

function Drawer(title, children){
  const root = el('div',{class:'drawer'});
  root.onclick = (e)=>{ if(e.target===root) root.remove(); };
  const sheet = el('div',{class:'sheet'},[
    el('div',{style:'display:flex; align-items:center; justify-content:space-between; gap:10px;'},[
      el('h3',{textContent:title}),
      el('button',{class:'ghost',textContent:'閉じる',onclick:()=>root.remove()}),
    ]),
    ...children
  ]);
  root.appendChild(sheet);
  return root;
}

function Topbar(l, s){
  return el('div',{class:'topbar'},[
    el('div',{class:'brand'},[
      el('img',{src:l.emblem||placeholderLogo(l.name),alt:''}),
      el('div',{class:'t'},[
        el('strong',{textContent:l.name}),
        el('span',{textContent:`シーズン: ${s?.name||'—'}`}),
      ])
    ]),
    el('div',{class:'actions'},[
      el('button',{class:cls('tab', state.tab==='standings'&&'active'),textContent:'順位表',onclick:()=>{state.tab='standings'; render();}}),
      el('button',{class:cls('tab', state.tab==='fixtures'&&'active'),textContent:'日程/結果',onclick:()=>{state.tab='fixtures'; render();}}),
      el('button',{class:cls('tab', state.tab==='clubs'&&'active'),textContent:'クラブ',onclick:()=>{state.tab='clubs'; render();}}),
      el('button',{class:cls('tab', state.tab==='news'&&'active'),textContent:'お知らせ',onclick:()=>{state.tab='news'; render();}}),
      el('button',{class:'primary',textContent:'管理',onclick:()=>{state.adminOpen=true; render();}}),
    ])
  ]);
}

function DivisionChips(s){
  return el('div',{class:'chips'}, s.divisions.map(d=>{
    const c = el('div',{class:cls('chip', state.divisionId===d.id && 'active')},[
      el('img',{src:d.emblem||placeholderLogo(d.name),alt:''}),
      el('span',{textContent:d.name}),
    ]);
    c.onclick = ()=>{ state.divisionId=d.id; render(); };
    return c;
  }));
}

function bandColorForRank(season, divisionId, rank){
  const b = (season.rankBands||[]).find(x=>x.divisionId===divisionId && rank>=x.from && rank<=x.to);
  return b?.color ?? null;
}

function FormDots(form){
  const wrap = el('div',{class:'formdots'});
  for(let i=0;i<5;i++){
    const v = form?.[i] ?? null;
    const c = v==='W'?'win':(v==='D'?'draw':(v==='L'?'lose':null));
    wrap.appendChild(el('div',{class:cls('dot', c)}));
  }
  return wrap;
}

function StandingsPanel(l, s, d){
  const standings = computeStandings(l, s, d);
  const header = el('div',{class:'panelHeader'},[
    el('h2',{textContent:'リーグ順位表'}),
    el('div',{class:'small',textContent:`${d.teamIds.length} teams`})
  ]);

  const divInfo = el('div',{style:'padding:10px 12px; display:flex; align-items:center; gap:10px;'},[
    el('img',{src:d.emblem||placeholderLogo(d.name),alt:'',style:'width:28px;height:28px;border-radius:10px;border:1px solid rgba(255,255,255,.12);'}),
    el('div',{},[
      el('div',{style:'font-family:Rajdhani, Noto Sans JP, sans-serif; font-weight:700; font-size:18px;',textContent:d.name}),
      el('div',{class:'small',textContent:'ディビジョン切替は上のボタン'}),
    ])
  ]);

  const th = ['順位','チーム','試合','勝点','得失点','得点','失点','勝','分','負','調子'];
  const table = el('table',{class:'table'},[
    el('thead',{},[
      el('tr',{}, th.map(t=>el('th',{textContent:t})))
    ]),
    el('tbody',{}, standings.map((r,idx)=>{
      const team = l.teams.find(t=>t.id===r.teamId);
      const move = r.movement||0;
      const moveEl = el('span',{class:cls('movement', move>0&&'up', move<0&&'down', move===0&&'same'),
        textContent: move>0?'▲':(move<0?'▼':'▬')});
      const line = el('div',{class:'rankline', style:`background:${bandColorForRank(s, d.id, idx+1)||'transparent'}`});
      const teamCell = el('div',{class:'teamcell',onclick:()=>{state.drawerTeamId=team.id; render();}},[
        el('img',{src:team.emblem||placeholderLogo(team.name),alt:''}),
        el('div',{class:'name',textContent:team.name}),
      ]);
      return el('tr',{},[
        el('td',{},[el('div',{class:'poscell'},[
          line, el('div',{textContent:String(idx+1)}), moveEl
        ])]),
        el('td',{},[teamCell]),
        el('td',{textContent:r.played}),
        el('td',{textContent:r.points}),
        el('td',{textContent:r.gd}),
        el('td',{textContent:r.gf}),
        el('td',{textContent:r.ga}),
        el('td',{textContent:r.w}),
        el('td',{textContent:r.d}),
        el('td',{textContent:r.l}),
        el('td',{},[FormDots(r.form)]),
      ]);
    }))
  ]);

  const legend = el('div',{class:'legend'}, (s.rankBands||[])
    .filter(b=>b.divisionId===d.id)
    .sort((a,b)=>a.from-b.from)
    .map(b=>el('div',{class:'legendItem'},[
      el('div',{class:'legendLine',style:`background:${b.color}`}),
      el('span',{textContent:b.name}),
      el('span',{class:'small',textContent:`${b.from}〜${b.to}`}),
    ]))
  );

  return el('div',{class:'panel'},[
    header,
    el('div',{class:'pad'},[DivisionChips(s)]),
    divInfo,
    table,
    legend,
  ]);
}

function MatchRow(l, s, m){
  const home = l.teams.find(t=>t.id===m.homeTeamId);
  const away = l.teams.find(t=>t.id===m.awayTeamId);

  const hs = el('input',{inputmode:'numeric',value:m.homeScore??'',onchange:(e)=>updateScore(s,m,'home',e.target.value)});
  const as = el('input',{inputmode:'numeric',value:m.awayScore??'',onchange:(e)=>updateScore(s,m,'away',e.target.value)});

  return el('div',{class:'match'},[
    el('div',{class:'teamMini'},[
      el('img',{src:home?.emblem||placeholderLogo(home?.name||'H'),alt:''}),
      el('span',{textContent:home?.name||'HOME'}),
    ]),
    el('div',{class:'scorebox'},[
      hs, el('span',{class:'dash',textContent:'-'}), as
    ]),
    el('div',{class:'teamMini',style:'justify-content:flex-end;'},[
      el('span',{textContent:away?.name||'AWAY'}),
      el('img',{src:away?.emblem||placeholderLogo(away?.name||'A'),alt:''}),
    ]),
  ]);
}

function snapshotStandings(l, s, divisionId){
  const d = s.divisions.find(x=>x.id===divisionId);
  if(!d) return;
  const played = (s.matches||[]).filter(m=>m.type==='league' && m.divisionId===divisionId && m.played);
  if(!played.length) return;
  const maxRound = Math.max(...played.map(m=>m.round));
  const rows = computeStandings(l, s, d);
  s.standingSnapshots = s.standingSnapshots || {};
  s.standingSnapshots[divisionId] = s.standingSnapshots[divisionId] || {};
  s.standingSnapshots[divisionId][maxRound] = rows.map(x=>x.teamId);
}

function updateScore(season, match, side, v){
  const n = v==='' ? null : Number(v);
  if(v!=='' && (Number.isNaN(n) || n<0 || n>99)){
    toast('0〜99で入力してね');
    render();
    return;
  }
  if(side==='home') match.homeScore = n;
  if(side==='away') match.awayScore = n;
  match.played = (match.homeScore!==null && match.awayScore!==null);
  match.playedAt = match.played ? Date.now() : null;

  const l = league();
  snapshotStandings(l, season, match.divisionId);

  saveDB(data());
  render();
}

function FixturesPanel(l, s, d){
  const matches = (s.matches||[]).filter(m=>m.type==='league' && m.divisionId===d.id);
  const rounds = [...new Set(matches.map(m=>m.round))].sort((a,b)=>a-b);

  const header = el('div',{class:'panelHeader'},[
    el('h2',{textContent:'日程/結果'}),
    el('div',{class:'small',textContent:'スコア入力で自動反映'})
  ]);

  const tools = el('div',{class:'pad'},[
    el('div',{class:'row3'},[
      el('button',{textContent:'日程生成',onclick:()=>openScheduleGen(l,s,d)}),
      el('button',{textContent:'シーズンリセット',onclick:()=>resetDivisionSeason(s,d)}),
      el('button',{textContent:'任意試合',onclick:()=>openExtraMatch(l,s,d)}),
    ]),
    el('div',{class:'small',style:'margin-top:8px;'},[
      document.createTextNode('※任意試合は「戦績に反映する/しない」を選べます。')
    ])
  ]);

  const list = el('div',{class:'list'}, rounds.length ? rounds.flatMap(r=>{
    const ms = matches.filter(m=>m.round===r);
    return [
      el('div',{class:'badge',style:'margin:6px 2px 10px;',textContent:`第${r}節`}),
      ...ms.map(m=>MatchRow(l,s,m)),
      el('div',{class:'hr'}),
    ];
  }) : [el('div',{class:'small',textContent:'まだ日程がありません。「日程生成」を押してください。'})]);

  // extra matches list
  const extras = (s.extraMatches||[]).filter(m=>m.type==='league' && m.divisionId===d.id);
  const extraBlock = el('div',{class:'pad'},[
    el('div',{class:'badge',textContent:'任意試合一覧'}),
    el('div',{class:'small',style:'margin-top:6px;'},[document.createTextNode('入れ替え戦など（削除/編集は管理画面で拡張可）')]),
    el('div',{class:'hr'}),
    el('div',{class:'list'}, extras.length ? extras.map(m=>{
      const row = MatchRow(l,s,m);
      row.prepend(el('div',{class:'badge',style:'position:absolute;transform:translateY(-28px);',textContent:m.name||'任意試合'}));
      return el('div',{style:'position:relative;'},[row]);
    }) : el('div',{class:'small',textContent:'任意試合はまだありません。'}))
  ]);

  return el('div',{class:'panel'},[
    header,
    tools,
    list,
    extraBlock
  ]);
}

function resetDivisionSeason(season, division){
  if(!confirm('このディビジョンの今シーズン結果をリセットします。OK？')) return;
  for(const m of (season.matches||[]).filter(m=>m.type==='league' && m.divisionId===division.id)){
    m.homeScore=null; m.awayScore=null; m.played=false; m.playedAt=null;
  }
  season.extraMatches = (season.extraMatches||[]).filter(m=>!(m.type==='league' && m.divisionId===division.id));
  season.standingSnapshots = season.standingSnapshots || {};
  season.standingSnapshots[division.id] = {};
  saveDB(data());
  toast('リセットしました');
  render();
}

function openScheduleGen(l, s, d){
  const modal = Drawer('日程生成',[
    el('div',{class:'small'},[document.createTextNode('同一対戦回数(1〜5)と、Home/Away区別の有無を選べます。')]),
    el('div',{class:'row'},[
      el('div',{},[
        el('div',{class:'small',textContent:'対戦回数'}),
        el('select',{id:'rep'}, [1,2,3,4,5].map(n=>el('option',{value:n,textContent:`${n}回`}))),
      ]),
      el('div',{},[
        el('div',{class:'small',textContent:'Home/Away'}),
        el('select',{id:'ha'},[
          el('option',{value:'yes',textContent:'区別する'}),
          el('option',{value:'no',textContent:'区別しない'}),
        ])
      ])
    ]),
    el('div',{class:'hr'}),
    el('div',{class:'row'},[
      el('button',{class:'primary',textContent:'生成する',onclick:()=>{
        const rep = Number(modal.querySelector('#rep').value);
        const ha = modal.querySelector('#ha').value==='yes';
        const gen = generateLeagueSchedule(d.teamIds, rep, ha);

        // remove existing league matches in this division
        s.matches = (s.matches||[]).filter(m=>!(m.type==='league' && m.divisionId===d.id));
        for(const x of gen){
          s.matches.push({
            id: uid('m_'),
            type:'league',
            seasonId: s.id,
            divisionId: d.id,
            round: x.round,
            homeTeamId: x.home,
            awayTeamId: x.away,
            homeScore: null,
            awayScore: null,
            played: false,
            playedAt: null
          });
        }
        s.standingSnapshots = s.standingSnapshots || {};
        s.standingSnapshots[d.id] = {};
        saveDB(data());
        toast('日程を生成しました');
        modal.remove();
        render();
      }}),
      el('button',{textContent:'閉じる',onclick:()=>modal.remove()}),
    ])
  ]);
  document.body.appendChild(modal);
}

function openExtraMatch(l, s, d){
  const modal = Drawer('任意試合を作成',[
    el('div',{class:'small'},[document.createTextNode('入れ替え戦など、任意の試合を追加できます。')]),
    el('div',{},[
      el('div',{class:'small',textContent:'試合名'}),
      el('input',{id:'xname',placeholder:'例）入れ替え戦 第1戦'}),
    ]),
    el('div',{class:'row'},[
      el('div',{},[
        el('div',{class:'small',textContent:'ホーム'}),
        el('select',{id:'xhome'}, d.teamIds.map(id=>{
          const t=l.teams.find(x=>x.id===id);
          return el('option',{value:id,textContent:t?.name||id});
        }))
      ]),
      el('div',{},[
        el('div',{class:'small',textContent:'アウェイ'}),
        el('select',{id:'xaway'}, d.teamIds.map(id=>{
          const t=l.teams.find(x=>x.id===id);
          return el('option',{value:id,textContent:t?.name||id});
        }))
      ])
    ]),
    el('div',{class:'row'},[
      el('div',{},[
        el('div',{class:'small',textContent:'スコア(H)'}),
        el('input',{id:'xhs',inputmode:'numeric'})
      ]),
      el('div',{},[
        el('div',{class:'small',textContent:'スコア(A)'}),
        el('input',{id:'xas',inputmode:'numeric'})
      ])
    ]),
    el('label',{class:'badge',style:'margin-top:10px; cursor:pointer;'},[
      el('input',{id:'xinc',type:'checkbox',checked:true,style:'width:auto;'}),
      el('span',{textContent:'戦績/順位に反映する'})
    ]),
    el('div',{class:'hr'}),
    el('div',{class:'row'},[
      el('button',{class:'primary',textContent:'追加',onclick:()=>{
        const name = modal.querySelector('#xname').value.trim() || '任意試合';
        const home = modal.querySelector('#xhome').value;
        const away = modal.querySelector('#xaway').value;
        if(home===away){ toast('同じチームは選べません'); return; }
        const hs = modal.querySelector('#xhs').value.trim();
        const as = modal.querySelector('#xas').value.trim();
        const hsn = hs===''? null : Number(hs);
        const asn = as===''? null : Number(as);
        if((hs!=='' && Number.isNaN(hsn)) || (as!=='' && Number.isNaN(asn))){ toast('スコアは数字'); return; }
        const include = modal.querySelector('#xinc').checked;
        s.extraMatches = s.extraMatches || [];
        s.extraMatches.push({
          id: uid('x_'),
          type:'league',
          seasonId: s.id,
          divisionId: d.id,
          name,
          homeTeamId: home,
          awayTeamId: away,
          homeScore: hsn,
          awayScore: asn,
          played: (hsn!==null && asn!==null),
          playedAt: (hsn!==null && asn!==null) ? Date.now() : null,
          includeInStats: include
        });
        saveDB(data());
        toast('任意試合を追加しました');
        modal.remove();
        render();
      }}),
      el('button',{textContent:'閉じる',onclick:()=>modal.remove()}),
    ])
  ]);
  document.body.appendChild(modal);
}

function ClubsPanel(l, s, d){
  const teams = d.teamIds.map(id=>l.teams.find(t=>t.id===id)).filter(Boolean);
  return el('div',{class:'panel'},[
    el('div',{class:'panelHeader'},[
      el('h2',{textContent:'クラブ'}),
      el('div',{class:'small',textContent:'タップで詳細'})
    ]),
    el('div',{class:'pad'},[DivisionChips(s)]),
    el('div',{class:'list'},[
      el('div',{class:'grid2'}, teams.map(t=>el('div',{class:'card',onclick:()=>{state.drawerTeamId=t.id; render();}},[
        el('img',{src:t.emblem||placeholderLogo(t.name),alt:''}),
        el('div',{class:'meta'},[
          el('strong',{textContent:t.name}),
          el('span',{textContent:t.comment||' '})
        ])
      ])))
    ])
  ]);
}

function NewsPanel(l){
  const items = (l.news||[]).slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  return el('div',{class:'panel'},[
    el('div',{class:'panelHeader'},[
      el('h2',{textContent:'お知らせ'}),
      el('div',{class:'small',textContent:'管理で編集'})
    ]),
    el('div',{class:'list'}, items.length ? items.map(n=>el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
      el('div',{class:'small',textContent:new Date(n.createdAt||Date.now()).toLocaleString('ja-JP')}),
      el('div',{style:'white-space:pre-wrap;'},[document.createTextNode(n.text||'')])
    ])) : [el('div',{class:'small',textContent:'お知らせはまだありません。'})])
  ]);
}

/* ----- Team drawer (team info + players + season history) ----- */
function findPlayerConflicts(l){
  const map = {};
  for(const t of l.teams){
    for(const p of (t.players||[])){
      const k = normalizePlayerId(p.pid||'');
      if(!k) continue;
      map[k] = map[k] || [];
      map[k].push({ teamId:t.id, teamName:t.name, playerId:p.id, playerName:p.name });
    }
  }
  return map;
}

function openTransferPlayer(l, fromTeam, player){
  const modal = Drawer('移籍先を選択',[
    el('div',{class:'small',textContent:'移籍先のチームをタップすると移籍します。'}),
    el('div',{class:'hr'}),
    el('div',{class:'grid2'}, l.teams.filter(t=>t.id!==fromTeam.id).map(t=>el('div',{class:'card',onclick:()=>{
      t.players = t.players || [];
      fromTeam.players = fromTeam.players || [];
      t.players.push({...player});
      fromTeam.players = fromTeam.players.filter(x=>x.id!==player.id);
      saveDB(data());
      toast(`${t.name} に移籍しました`);
      modal.remove();
      render();
    }},[
      el('img',{src:t.emblem||placeholderLogo(t.name),alt:''}),
      el('div',{class:'meta'},[
        el('strong',{textContent:t.name}),
        el('span',{textContent:t.comment||' '})
      ])
    ])))
  ]);
  document.body.appendChild(modal);
}

function openAddPlayer(l, team){
  const modal = Drawer('選手を追加',[
    el('div',{class:'small'},[document.createTextNode('IDは13桁。例: 1234-567-890-123（リーグ内で重複不可）')]),
    el('div',{class:'row'},[
      el('div',{},[
        el('div',{class:'small',textContent:'名前'}),
        el('input',{id:'pname',placeholder:'選手名'})
      ]),
      el('div',{},[
        el('div',{class:'small',textContent:'ID'}),
        el('input',{id:'pid',class:'kbd',placeholder:'1234-567-890-123'})
      ])
    ]),
    el('div',{class:'hr'}),
    el('div',{class:'row'},[
      el('button',{class:'primary',textContent:'追加',onclick:()=>{
        const name = modal.querySelector('#pname').value.trim() || 'Player';
        const pid = normalizePlayerId(modal.querySelector('#pid').value);
        const map = findPlayerConflicts(l);
        if(pid && map[pid]?.length){
          const x = map[pid][0];
          toast(`ID重複: ${x.teamName}/${x.playerName}`);
          return;
        }
        team.players = team.players || [];
        team.players.push({ id: uid('p_'), name, pid });
        saveDB(data());
        toast('追加しました');
        modal.remove();
        render();
      }}),
      el('button',{textContent:'閉じる',onclick:()=>modal.remove()}),
    ])
  ]);
  document.body.appendChild(modal);
}

function teamSeasonHistory(l, team){
  const wrap = el('div',{});
  for(const s of l.seasons){
    const all = [
      ...(s.matches||[]).filter(m=>m.type==='league' && m.played && (m.homeTeamId===team.id || m.awayTeamId===team.id)),
      ...((s.extraMatches||[]).filter(m=>m.type==='league' && m.played && (m.homeTeamId===team.id || m.awayTeamId===team.id))),
    ];
    const pts = all.reduce((acc,m)=>{
      const isHome = m.homeTeamId===team.id;
      const gf = isHome ? m.homeScore : m.awayScore;
      const ga = isHome ? m.awayScore : m.homeScore;
      if(gf>ga) acc+=3;
      else if(gf===ga) acc+=1;
      return acc;
    },0);

    wrap.appendChild(el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
      el('div',{style:'display:flex; align-items:center; justify-content:space-between; gap:10px;'},[
        el('div',{},[
          el('div',{style:'font-family:Rajdhani, Noto Sans JP, sans-serif; font-weight:700; font-size:16px;',textContent:s.name}),
          el('div',{class:'small',textContent:`試合: ${all.length} / 勝点: ${pts}`})
        ]),
        el('button',{textContent:'結果を見る',onclick:()=>openSeasonMatches(l,s,team)})
      ])
    ]));
  }
  return wrap;
}

function openSeasonMatches(l, season, team){
  const ms = [
    ...(season.matches||[]).filter(m=>m.type==='league' && (m.homeTeamId===team.id || m.awayTeamId===team.id)),
    ...((season.extraMatches||[]).filter(m=>m.type==='league' && (m.homeTeamId===team.id || m.awayTeamId===team.id))),
  ];
  const modal = Drawer(`結果: ${season.name}`,[
    el('div',{class:'small',textContent:'このシーズンでの試合一覧です。'}),
    el('div',{class:'hr'}),
    el('div',{class:'list'}, ms.length ? ms.map(m=>{
      const home = l.teams.find(t=>t.id===m.homeTeamId);
      const away = l.teams.find(t=>t.id===m.awayTeamId);
      return el('div',{class:'match'},[
        el('div',{class:'teamMini'},[
          el('img',{src:home?.emblem||placeholderLogo(home?.name||'H'),alt:''}),
          el('span',{textContent:home?.name||'HOME'}),
        ]),
        el('div',{class:'scorebox'},[
          el('span',{class:'kbd',textContent:(m.homeScore??'-')}),
          el('span',{class:'dash',textContent:'-'}),
          el('span',{class:'kbd',textContent:(m.awayScore??'-')}),
        ]),
        el('div',{class:'teamMini',style:'justify-content:flex-end;'},[
          el('span',{textContent:away?.name||'AWAY'}),
          el('img',{src:away?.emblem||placeholderLogo(away?.name||'A'),alt:''}),
        ]),
      ]);
    }) : el('div',{class:'small',textContent:'試合がありません。'}))
  ]);
  document.body.appendChild(modal);
}

function TeamDrawer(l, teamId){
  const team = l.teams.find(t=>t.id===teamId);
  if(!team) return null;
  const conflicts = findPlayerConflicts(l);

  const modal = Drawer('チーム情報',[
    el('div',{style:'display:flex; gap:10px; align-items:center;'},[
      el('img',{src:team.emblem||placeholderLogo(team.name),alt:'',style:'width:60px;height:60px;border-radius:18px;border:1px solid rgba(255,255,255,.12);'}),
      el('div',{style:'flex:1; min-width:0;'},[
        el('div',{class:'small',textContent:'チーム名'}),
        el('input',{value:team.name,onchange:(e)=>{team.name=e.target.value; saveDB(data()); render();}})
      ])
    ]),
    el('div',{class:'small',style:'margin-top:10px;',textContent:'コメント'}),
    el('textarea',{value:team.comment||'',onchange:(e)=>{team.comment=e.target.value; saveDB(data());}}),

    el('div',{class:'hr'}),

    el('div',{style:'display:flex; align-items:center; justify-content:space-between; gap:10px;'},[
      el('div',{class:'badge',textContent:'選手'}),
      el('button',{class:'primary',textContent:'選手追加',onclick:()=>openAddPlayer(l,team)})
    ]),
    el('div',{class:'small',style:'margin-top:6px;',textContent:'IDが重複すると下に赤表示されます。'}),
    el('div',{style:'margin-top:8px;'}, (team.players||[]).length ? (team.players||[]).map(p=>{
      const k = normalizePlayerId(p.pid||'');
      const c = conflicts[k];
      const conflictText = (k && c && c.length>1) ? `重複: ${c.map(x=>`${x.teamName}/${x.playerName}`).join(' , ')}` : '';
      return el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
        el('div',{class:'row'},[
          el('div',{},[
            el('div',{class:'small',textContent:'名前'}),
            el('input',{value:p.name||'',onchange:(e)=>{p.name=e.target.value; saveDB(data()); render();}})
          ]),
          el('div',{},[
            el('div',{class:'small',textContent:'ID'}),
            el('input',{class:'kbd',value:formatPlayerId(p.pid||''),placeholder:'1234-567-890-123',
              onchange:(e)=>{
                const nid = normalizePlayerId(e.target.value);
                const map = findPlayerConflicts(l);
                if(nid && map[nid]?.some(x=>x.playerId!==p.id)){
                  const first = map[nid].find(x=>x.playerId!==p.id);
                  toast(`ID重複: ${first.teamName}/${first.playerName}`);
                  e.target.value = formatPlayerId(p.pid||'');
                  return;
                }
                p.pid = nid;
                e.target.value = formatPlayerId(nid);
                saveDB(data()); render();
              }})
          ])
        ]),
        conflictText ? el('div',{class:'small',style:'color:var(--bad); margin-top:6px;',textContent:conflictText}) : null,
        el('div',{style:'display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;'},[
          el('button',{textContent:'移籍',onclick:()=>openTransferPlayer(l,team,p)}),
          el('button',{class:'danger',textContent:'削除',onclick:()=>{
            if(!confirm('この選手を削除します。OK？')) return;
            team.players = (team.players||[]).filter(x=>x.id!==p.id);
            saveDB(data()); render();
          }})
        ])
      ]);
    }) : el('div',{class:'small',textContent:'まだ選手がいません。'})),

    el('div',{class:'hr'}),
    el('div',{class:'badge',textContent:'シーズン別 戦績/結果'}),
    el('div',{class:'small',style:'margin-top:6px;',textContent:'各シーズンの試合結果一覧を開けます。'}),
    teamSeasonHistory(l, team),
  ]);

  return modal;
}

/* ----- Admin Drawer ----- */
function AdminDrawer(l){
  const s = activeSeason(l);
  const d = s ? activeDivision(s) : null;

  const modal = Drawer('管理画面',[
    el('div',{class:'badge',textContent:'リーグ作成/一覧'}),
    LeagueListEditor(),
    el('div',{class:'hr'}),

    l ? el('div',{class:'badge',textContent:'リーグ情報'}) : null,
    l ? LeagueEditor(l) : null,
    el('div',{class:'hr'}),

    l ? el('div',{class:'badge',textContent:'チーム登録'}) : null,
    l ? TeamsEditor(l) : null,
    el('div',{class:'hr'}),

    l ? el('div',{class:'badge',textContent:'ディビジョン'}) : null,
    (l && s) ? DivisionsEditor(l, s) : null,
    el('div',{class:'hr'}),

    l ? el('div',{class:'badge',textContent:'シーズン'}) : null,
    (l && s) ? SeasonEditor(l, s) : null,
    el('div',{class:'hr'}),

    (l && s && d) ? el('div',{class:'badge',textContent:'順位カラー（ライン）'}) : null,
    (l && s && d) ? RankBandsEditor(s, d) : null,
    el('div',{class:'hr'}),

    l ? el('div',{class:'badge',textContent:'お知らせ'}) : null,
    l ? NewsEditor(l) : null,
  ].filter(Boolean));
  return modal;
}

function LeagueListEditor(){
  const dataObj = data();
  const wrap = el('div',{style:'margin-top:8px;'});
  wrap.appendChild(el('div',{class:'small',textContent:'リーグは複数作れます（ここで切替）'}));

  const list = el('div',{style:'margin-top:10px;'}, dataObj.leagues.map(lg=>{
    const card = el('div',{class:'card',onclick:()=>{
      state.leagueId = lg.id;
      state.divisionId = null;
      saveDB(dataObj);
      render();
    }},[
      el('img',{src:lg.emblem||placeholderLogo(lg.name),alt:''}),
      el('div',{class:'meta'},[
        el('strong',{textContent:lg.name}),
        el('span',{textContent:lg.comment||' '})
      ])
    ]);
    return card;
  }));
  wrap.appendChild(list);

  wrap.appendChild(el('div',{class:'row',style:'margin-top:10px;'},[
    el('button',{class:'primary',textContent:'リーグ作成',onclick:()=>createLeague()}),
    el('button',{class:'danger',textContent:'現在リーグ削除',onclick:()=>{
      const dataObj2 = data();
      const l = league();
      if(!l) return;
      if(!confirm(`${l.name} を削除します。OK？`)) return;
      dataObj2.leagues = dataObj2.leagues.filter(x=>x.id!==l.id);
      saveDB(dataObj2);
      state.leagueId = dataObj2.leagues[0]?.id ?? null;
      state.divisionId = null;
      render();
    }})
  ]));
  return wrap;
}

function createLeague(){
  const name = prompt('リーグ名', 'My League');
  if(!name) return;
  const dataObj = data();
  const l = {
    id: uid('l_'),
    name,
    comment:'',
    emblem:'',
    teams: Array.from({length:10}).map((_,i)=>({ id: uid('t_'), name:`Team${i+1}`, comment:'', emblem:'', players:[] })),
    news: [],
    seasons: [],
    activeSeasonId: null,
  };
  const s = {
    id: uid('s_'),
    name:'Season 1',
    createdAt: Date.now(),
    divisions:[{ id: uid('d_'), name:'Division 1', emblem:'', teamIds:l.teams.map(t=>t.id) }],
    matches:[],
    extraMatches:[],
    rankBands:[
      { id: uid('b_'), divisionId:null, name:'優勝', from:1, to:1, color:'#ffd54a' },
      { id: uid('b_'), divisionId:null, name:'入れ替え戦', from:8, to:8, color:'#ffb84a' },
      { id: uid('b_'), divisionId:null, name:'降格', from:9, to:10, color:'#ff5b6b' },
    ],
    standingSnapshots:{},
  };
  s.rankBands.forEach(b=>b.divisionId = s.divisions[0].id);
  l.seasons.push(s);
  l.activeSeasonId = s.id;
  dataObj.leagues.push(l);
  saveDB(dataObj);
  state.leagueId = l.id;
  state.divisionId = s.divisions[0].id;
  toast('リーグを作成しました');
  render();
}

function LeagueEditor(l){
  return el('div',{style:'margin-top:8px;'},[
    el('div',{class:'small',textContent:'リーグ名'}),
    el('input',{value:l.name,onchange:(e)=>{l.name=e.target.value; saveDB(data()); render();}}),
    el('div',{class:'small',style:'margin-top:8px;',textContent:'コメント'}),
    el('textarea',{value:l.comment||'',onchange:(e)=>{l.comment=e.target.value; saveDB(data());}}),
    el('div',{class:'small',style:'margin-top:8px;',textContent:'エンブレム（画像URL / dataURL）'}),
    el('input',{value:l.emblem||'',placeholder:'https://... または data:image/...',onchange:(e)=>{l.emblem=e.target.value; saveDB(data()); render();}})
  ]);
}

function TeamsEditor(l){
  const wrap = el('div',{style:'margin-top:8px;'});
  wrap.appendChild(el('button',{class:'primary',textContent:'チーム追加',onclick:()=>{
    l.teams.push({ id: uid('t_'), name:`Team${l.teams.length+1}`, comment:'', emblem:'', players:[] });
    // also add to current division by default? (no: user assigns in division editor)
    saveDB(data()); render();
  }}));
  wrap.appendChild(el('div',{class:'small',style:'margin-top:8px;',textContent:'※削除すると過去シーズンの試合も消えます'}));

  for(const t of l.teams){
    wrap.appendChild(el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
      el('div',{style:'display:flex; align-items:center; gap:10px;'},[
        el('img',{src:t.emblem||placeholderLogo(t.name),alt:'',style:'width:44px;height:44px;border-radius:14px;border:1px solid rgba(255,255,255,.12);'}),
        el('div',{style:'flex:1; min-width:0;'},[
          el('div',{class:'small',textContent:'チーム名'}),
          el('input',{value:t.name,onchange:(e)=>{t.name=e.target.value; saveDB(data()); render();}})
        ])
      ]),
      el('div',{class:'row',style:'margin-top:10px;'},[
        el('div',{},[
          el('div',{class:'small',textContent:'コメント'}),
          el('input',{value:t.comment||'',onchange:(e)=>{t.comment=e.target.value; saveDB(data());}})
        ]),
        el('div',{},[
          el('div',{class:'small',textContent:'エンブレムURL'}),
          el('input',{value:t.emblem||'',onchange:(e)=>{t.emblem=e.target.value; saveDB(data()); render();}})
        ])
      ]),
      el('div',{style:'display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;'},[
        el('button',{textContent:'チーム詳細',onclick:()=>{state.drawerTeamId=t.id; state.adminOpen=false; render();}}),
        el('button',{class:'danger',textContent:'削除',onclick:()=>{
          if(!confirm(`${t.name} を削除します。OK？`)) return;
          // remove from divisions & matches across seasons
          for(const s of l.seasons){
            for(const d of s.divisions){
              d.teamIds = d.teamIds.filter(id=>id!==t.id);
            }
            s.matches = (s.matches||[]).filter(m=>m.homeTeamId!==t.id && m.awayTeamId!==t.id);
            s.extraMatches = (s.extraMatches||[]).filter(m=>m.homeTeamId!==t.id && m.awayTeamId!==t.id);
          }
          l.teams = l.teams.filter(x=>x.id!==t.id);
          saveDB(data()); render();
        }})
      ])
    ]));
  }
  return wrap;
}

function DivisionsEditor(l, s){
  const wrap = el('div',{style:'margin-top:8px;'});
  wrap.appendChild(el('div',{class:'small',textContent:'ディビジョンを追加/編集し、チーム登録一覧から所属を振り分けます。'}));

  wrap.appendChild(el('button',{class:'primary',style:'margin-top:8px;',textContent:'ディビジョン追加',onclick:()=>{
    const name = prompt('ディビジョン名','New Division');
    if(!name) return;
    s.divisions.push({ id: uid('d_'), name, emblem:'', teamIds:[] });
    saveDB(data());
    state.divisionId = s.divisions[s.divisions.length-1].id;
    render();
  }}));

  wrap.appendChild(el('div',{class:'pad'},[DivisionChips(s)]));

  const d = activeDivision(s);
  if(!d){
    wrap.appendChild(el('div',{class:'small',textContent:'ディビジョンがありません。'}));
    return wrap;
  }

  wrap.appendChild(el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
    el('div',{class:'row'},[
      el('div',{},[
        el('div',{class:'small',textContent:'名前'}),
        el('input',{value:d.name,onchange:(e)=>{d.name=e.target.value; saveDB(data()); render();}})
      ]),
      el('div',{},[
        el('div',{class:'small',textContent:'エンブレムURL'}),
        el('input',{value:d.emblem||'',onchange:(e)=>{d.emblem=e.target.value; saveDB(data()); render();}})
      ])
    ]),
    el('div',{style:'display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;'},[
      el('button',{class:'danger',textContent:'このディビジョン削除',onclick:()=>{
        if(!confirm(`${d.name} を削除します。OK？`)) return;
        // remove related matches
        s.matches = (s.matches||[]).filter(m=>m.divisionId!==d.id);
        s.extraMatches = (s.extraMatches||[]).filter(m=>m.divisionId!==d.id);
        s.rankBands = (s.rankBands||[]).filter(b=>b.divisionId!==d.id);
        s.divisions = s.divisions.filter(x=>x.id!==d.id);
        state.divisionId = s.divisions[0]?.id ?? null;
        saveDB(data()); render();
      }})
    ])
  ]));

  // assignment checklist
  wrap.appendChild(el('div',{class:'badge',textContent:'所属チーム（チェックで割り当て）'}));
  const box = el('div',{class:'panel',style:'padding:10px; margin-top:10px;'});
  for(const t of l.teams){
    const checked = d.teamIds.includes(t.id);
    const row = el('label',{style:'display:flex; align-items:center; gap:10px; padding:10px; border:1px solid rgba(255,255,255,.08); border-radius:14px; margin-bottom:10px; background:rgba(255,255,255,.03); cursor:pointer;'},[
      el('input',{type:'checkbox',checked,style:'width:auto;',onchange:(e)=>{
        const on = e.target.checked;
        // remove from all divisions first (exclusive membership)
        for(const dd of s.divisions) dd.teamIds = dd.teamIds.filter(id=>id!==t.id);
        if(on) d.teamIds.push(t.id);
        saveDB(data()); render();
      }}),
      el('img',{src:t.emblem||placeholderLogo(t.name),alt:'',style:'width:26px;height:26px;border-radius:8px;border:1px solid rgba(255,255,255,.12);'}),
      el('div',{style:'flex:1; min-width:0;'},[
        el('div',{style:'font-family:Rajdhani, Noto Sans JP, sans-serif; font-weight:700;',textContent:t.name}),
        el('div',{class:'small',textContent:t.comment||' '})
      ])
    ]);
    box.appendChild(row);
  }
  wrap.appendChild(box);
  return wrap;
}

function SeasonEditor(l, s){
  const wrap = el('div',{style:'margin-top:8px;'});
  wrap.appendChild(el('div',{class:'small',textContent:'シーズン名'}));
  wrap.appendChild(el('input',{value:s.name,onchange:(e)=>{s.name=e.target.value; saveDB(data()); render();}}));

  wrap.appendChild(el('div',{style:'display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;'},[
    el('button',{class:'primary',textContent:'シーズン追加',onclick:()=>addSeason(l)}),
    el('button',{textContent:'シーズン終了→次へ',onclick:()=>endSeason(l)}),
  ]));

  wrap.appendChild(el('div',{class:'small',style:'margin-top:10px;',textContent:'シーズン切替（過去データ保持）'}));
  for(const ss of l.seasons){
    const b = el('button',{class:cls('chip', l.activeSeasonId===ss.id && 'active'),style:'margin:6px 6px 0 0;'},[
      el('span',{textContent:ss.name})
    ]);
    b.onclick=()=>{ l.activeSeasonId=ss.id; state.divisionId=null; saveDB(data()); render(); };
    wrap.appendChild(b);
  }
  return wrap;
}

function cloneForNextSeason(prev){
  return {
    id: uid('s_'),
    name: '',
    createdAt: Date.now(),
    divisions: prev.divisions.map(d=>({ id: uid('d_'), name:d.name, emblem:d.emblem||'', teamIds:[...d.teamIds] })),
    matches: [],
    extraMatches: [],
    rankBands: (prev.rankBands||[]).map(b=>({ ...b, id: uid('b_'), divisionId: null })), // divisionId fix later
    standingSnapshots: {},
  };
}

function addSeason(l){
  const name = prompt('シーズン名', `Season ${l.seasons.length+1}`);
  if(!name) return;
  const prev = activeSeason(l);
  const ns = cloneForNextSeason(prev);
  ns.name = name;
  // fix divisionId mapping by name index
  ns.rankBands.forEach(b=>{
    const idx = prev.divisions.findIndex(d=>d.id===b.divisionId);
    b.divisionId = ns.divisions[Math.max(0,idx)]?.id ?? ns.divisions[0]?.id ?? null;
  });
  l.seasons.push(ns);
  l.activeSeasonId = ns.id;
  state.divisionId = ns.divisions[0]?.id ?? null;
  saveDB(data());
  toast('シーズンを追加しました');
  render();
}

function endSeason(l){
  if(!confirm('シーズンを終了して次シーズンに移行します。OK？')) return;
  const nextName = prompt('次シーズン名', `Season ${l.seasons.length+1}`);
  if(!nextName) return;
  const prev = activeSeason(l);
  const ns = cloneForNextSeason(prev);
  ns.name = nextName;
  ns.rankBands.forEach(b=>{
    const idx = prev.divisions.findIndex(d=>d.id===b.divisionId);
    b.divisionId = ns.divisions[Math.max(0,idx)]?.id ?? ns.divisions[0]?.id ?? null;
  });
  l.seasons.push(ns);
  l.activeSeasonId = ns.id;
  state.divisionId = ns.divisions[0]?.id ?? null;
  saveDB(data());
  toast('次シーズンへ移行しました');
  render();
}

function RankBandsEditor(season, division){
  season.rankBands = season.rankBands || [];
  const list = season.rankBands.filter(b=>b.divisionId===division.id).sort((a,b)=>a.from-b.from);

  const wrap = el('div',{style:'margin-top:8px;'});
  wrap.appendChild(el('div',{class:'small',textContent:`対象ディビ: ${division.name}（左のディビボタンで切替）`}));

  wrap.appendChild(el('button',{class:'primary',style:'margin-top:8px;',textContent:'ライン追加',onclick:()=>{
    season.rankBands.push({ id: uid('b_'), divisionId: division.id, name:'ライン', from:1, to:1, color:'#ffffff' });
    saveDB(data()); render();
  }}));

  for(const b of list){
    wrap.appendChild(el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
      el('div',{class:'row'},[
        el('div',{},[
          el('div',{class:'small',textContent:'名前'}),
          el('input',{value:b.name,onchange:(e)=>{b.name=e.target.value; saveDB(data()); render();}})
        ]),
        el('div',{},[
          el('div',{class:'small',textContent:'色'}),
          el('input',{type:'color',value:b.color,onchange:(e)=>{b.color=e.target.value; saveDB(data()); render();}})
        ]),
      ]),
      el('div',{class:'row'},[
        el('div',{},[
          el('div',{class:'small',textContent:'順位 From'}),
          el('input',{inputmode:'numeric',value:b.from,onchange:(e)=>{b.from=Math.max(1,Number(e.target.value||1)); saveDB(data()); render();}})
        ]),
        el('div',{},[
          el('div',{class:'small',textContent:'順位 To'}),
          el('input',{inputmode:'numeric',value:b.to,onchange:(e)=>{b.to=Math.max(b.from,Number(e.target.value||b.from)); saveDB(data()); render();}})
        ]),
      ]),
      el('div',{style:'display:flex; gap:8px; margin-top:10px;'},[
        el('button',{class:'danger',textContent:'削除',onclick:()=>{
          season.rankBands = season.rankBands.filter(x=>x.id!==b.id);
          saveDB(data()); render();
        }})
      ])
    ]));
  }
  return wrap;
}

function NewsEditor(l){
  l.news = l.news || [];
  const wrap = el('div',{style:'margin-top:8px;'});
  wrap.appendChild(el('button',{class:'primary',textContent:'お知らせ追加',onclick:()=>{
    l.news.unshift({ id: uid('n_'), text:'', createdAt: Date.now() });
    saveDB(data()); render();
  }}));
  for(const n of l.news){
    wrap.appendChild(el('div',{class:'panel',style:'padding:10px; margin:10px 0;'},[
      el('div',{class:'small',textContent:new Date(n.createdAt||Date.now()).toLocaleString('ja-JP')}),
      el('textarea',{value:n.text||'',onchange:(e)=>{n.text=e.target.value; saveDB(data());}}),
      el('div',{style:'display:flex; gap:8px; margin-top:10px;'},[
        el('button',{class:'danger',textContent:'削除',onclick:()=>{
          if(!confirm('削除します。OK？')) return;
          l.news = l.news.filter(x=>x.id!==n.id);
          saveDB(data()); render();
        }})
      ])
    ]));
  }
  return wrap;
}

/* ----- main render ----- */
function render(){
  const root = document.getElementById('app');
  root.innerHTML = '';

  const l = league();
  if(!l){
    root.appendChild(el('div',{class:'panel',style:'margin:14px;'},[
      el('div',{class:'panelHeader'},[
        el('h2',{textContent:'リーグがありません'}),
        el('div',{class:'small',textContent:'管理で作成'})
      ]),
      el('div',{class:'pad'},[
        el('button',{class:'primary',textContent:'管理を開く',onclick:()=>{state.adminOpen=true; render();}})
      ])
    ]));
  }else{
    const s = activeSeason(l);
    const d = s ? activeDivision(s) : null;
    root.appendChild(Topbar(l,s));

    const layout = el('div',{class:'layout'});
    if(state.tab==='standings') layout.appendChild(StandingsPanel(l,s,d));
    if(state.tab==='fixtures') layout.appendChild(FixturesPanel(l,s,d));
    if(state.tab==='clubs') layout.appendChild(ClubsPanel(l,s,d));
    if(state.tab==='news') layout.appendChild(NewsPanel(l));

    // Right panel: quick list (next & last)
    if(s && d && (state.tab==='standings' || state.tab==='fixtures' || state.tab==='clubs')){
      const right = el('div',{class:'panel'},[
        el('div',{class:'panelHeader'},[
          el('h2',{textContent:`${d.name} 直近`}),
          el('div',{class:'small',textContent:s.name})
        ]),
        el('div',{class:'pad'},[
          el('div',{class:'badge',textContent:'次の試合（未入力）'}),
        ]),
        el('div',{class:'list'},(()=>{
          const ms = (s.matches||[]).filter(m=>m.type==='league' && m.divisionId===d.id);
          const next = ms.filter(m=>!m.played).sort((a,b)=>a.round-b.round).slice(0,6);
          return next.length ? next.map(m=>MatchRow(l,s,m)) : el('div',{class:'small',textContent:'次の試合はありません。'});
        })()),
        el('div',{class:'pad'},[
          el('div',{class:'badge',textContent:'直近の結果'}),
        ]),
        el('div',{class:'list'},(()=>{
          const ms = (s.matches||[]).filter(m=>m.type==='league' && m.divisionId===d.id && m.played)
            .sort((a,b)=>(b.playedAt||0)-(a.playedAt||0)).slice(0,6);
          return ms.length ? ms.map(m=>MatchRow(l,s,m)) : el('div',{class:'small',textContent:'まだ結果がありません。'});
        })())
      ]);
      layout.appendChild(right);
    }else{
      layout.appendChild(el('div',{},[]));
    }

    root.appendChild(layout);
  }

  if(state.adminOpen){
    const d = AdminDrawer(league());
    document.body.appendChild(d);
    const oldRemove = d.remove.bind(d);
    d.remove = ()=>{ state.adminOpen=false; oldRemove(); render(); };
  }

  if(state.drawerTeamId && league()){
    const td = TeamDrawer(league(), state.drawerTeamId);
    document.body.appendChild(td);
    const oldRemove = td.remove.bind(td);
    td.remove = ()=>{ state.drawerTeamId=null; oldRemove(); render(); };
  }
}

render();
