export function generateLeagueSchedule(teamIds, repeats=1, homeAway=true){
  const ids = [...teamIds];
  if(ids.length < 2) return [];
  const isOdd = ids.length % 2 === 1;
  if(isOdd) ids.push(null);

  const size = ids.length;
  const roundsPerLeg = size - 1;
  const half = size / 2;

  let arr = [...ids];
  const rounds = [];

  for(let r=0; r<roundsPerLeg; r++){
    const pairs=[];
    for(let i=0;i<half;i++){
      const a=arr[i], b=arr[size-1-i];
      if(a===null || b===null) continue;
      const swap = ((r+i) % 2) === 1;
      const home = swap ? b : a;
      const away = swap ? a : b;
      pairs.push({home, away});
    }
    rounds.push(pairs);
    const fixed = arr[0];
    const rest = arr.slice(1);
    rest.unshift(rest.pop());
    arr = [fixed, ...rest];
  }

  const out=[];
  let roundNo=1;

  for(let rep=0; rep<repeats; rep++){
    const flip = homeAway && (rep % 2 === 1);
    for(const pairs of rounds){
      for(const p of pairs){
        if(homeAway){
          out.push({ round: roundNo, home: flip ? p.away : p.home, away: flip ? p.home : p.away });
        }else{
          const s = Math.random() < 0.5;
          out.push({ round: roundNo, home: s ? p.away : p.home, away: s ? p.home : p.away });
        }
      }
      roundNo++;
    }
  }
  return out;
}

export function teamForm5(season, divisionId, teamId){
  const ms = (season.matches||[])
    .filter(m=>m.type==='league' && m.divisionId===divisionId && m.played && (m.homeTeamId===teamId || m.awayTeamId===teamId))
    .sort((a,b)=>(a.playedAt||0)-(b.playedAt||0));
  return ms.slice(-5).map(m=>{
    const isHome = m.homeTeamId===teamId;
    const gf = isHome ? m.homeScore : m.awayScore;
    const ga = isHome ? m.awayScore : m.homeScore;
    if(gf>ga) return 'W';
    if(gf===ga) return 'D';
    return 'L';
  });
}

export function computeStandings(league, season, division){
  const map = {};
  for(const id of division.teamIds){
    map[id] = { teamId:id, played:0, w:0, d:0, l:0, gf:0, ga:0, points:0 };
  }

  const all = [
    ...(season.matches||[]).filter(m=>m.type==='league' && m.divisionId===division.id && m.played),
    ...((season.extraMatches||[]).filter(m=>m.type==='league' && m.divisionId===division.id && m.played && m.includeInStats)),
  ];

  for(const m of all){
    const home=map[m.homeTeamId], away=map[m.awayTeamId];
    if(!home || !away) continue;
    home.played++; away.played++;
    home.gf += m.homeScore; home.ga += m.awayScore;
    away.gf += m.awayScore; away.ga += m.homeScore;

    if(m.homeScore > m.awayScore){ home.w++; away.l++; home.points += 3; }
    else if(m.homeScore < m.awayScore){ away.w++; home.l++; away.points += 3; }
    else { home.d++; away.d++; home.points += 1; away.points += 1; }
  }

  const list = Object.values(map).map(r=>({
    ...r,
    gd: r.gf - r.ga,
    form: teamForm5(season, division.id, r.teamId),
  }));

  list.sort((a,b)=>{
    if(b.points!==a.points) return b.points-a.points;
    if(b.gd!==a.gd) return b.gd-a.gd;
    if(b.gf!==a.gf) return b.gf-a.gf;
    const an = league.teams.find(t=>t.id===a.teamId)?.name||'';
    const bn = league.teams.find(t=>t.id===b.teamId)?.name||'';
    return an.localeCompare(bn);
  });

  // movement from last snapshot
  const snap = season.standingSnapshots?.[division.id];
  if(snap){
    const rounds = Object.keys(snap).map(Number).sort((a,b)=>a-b);
    if(rounds.length>=2){
      const prev = snap[rounds[rounds.length-2]];
      const cur  = snap[rounds[rounds.length-1]];
      for(const r of list){
        const pr = prev.indexOf(r.teamId);
        const cr = cur.indexOf(r.teamId);
        r.movement = (pr>=0 && cr>=0) ? (pr - cr) : 0;
      }
    }else{
      for(const r of list) r.movement = 0;
    }
  }else{
    for(const r of list) r.movement = 0;
  }

  return list;
}
