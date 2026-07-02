// src/ai/battleshipAI.js
// Minimal, local Battleship AI module. Non-invasive: expects a boardState object
// and returns a shot {row, col} (0-based). No external deps, runs fully locally.

// boardState expected shape (examples):
// {
//   rows: 10,
//   cols: 10,
//   grid: [ // 2D array rows x cols with values: 'unknown' | 'miss' | 'hit' | 'sunk'
//     ['unknown', 'miss', ...],
//     ...
//   ],
//   remainingShips: [5,4,3,3,2] // lengths of ships not yet sunk
// }

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function inBounds(r, c, rows, cols) {
  return r >= 0 && c >= 0 && r < rows && c < cols;
}

function neighbors(r, c, rows, cols) {
  const n = [];
  [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,dc]) => {
    const rr = r+dr, cc = c+dc;
    if (inBounds(rr,cc,rows,cols)) n.push([rr,cc]);
  });
  return n;
}

function findHitClusters(grid) {
  const rows = grid.length, cols = grid[0].length;
  const seen = Array.from({length:rows},()=>Array(cols).fill(false));
  const clusters = [];
  for (let r=0;r<rows;r++){
    for (let c=0;c<cols;c++){
      if (!seen[r][c] && grid[r][c]==='hit'){
        const stack=[[r,c]]; seen[r][c]=true; const cluster=[];
        while(stack.length){
          const [cr,cc]=stack.pop(); cluster.push([cr,cc]);
          neighbors(cr,cc,rows,cols).forEach(([nr,nc])=>{
            if (!seen[nr][nc] && grid[nr][nc]==='hit'){ seen[nr][nc]=true; stack.push([nr,nc]); }
          });
        }
        clusters.push(cluster);
      }
    }
  }
  return clusters;
}

function parityHuntCells(rows, cols, grid, parity=2) {
  const candidates = [];
  for (let r=0;r<rows;r++){
    for (let c=0;c<cols;c++){
      if (grid[r][c]==='unknown' && ((r+c)%parity===0)) candidates.push([r,c]);
    }
  }
  return candidates;
}

function probabilityMap(rows, cols, grid, remainingShips) {
  const prob = Array.from({length:rows},()=>Array(cols).fill(0));
  const isUnknownOrHit = (r,c)=> grid[r][c]!=='miss' && grid[r][c]!=='sunk';
  const isHit = (r,c)=> grid[r][c]==='hit';

  for (const len of remainingShips){
    // horizontal placements
    for (let r=0;r<rows;r++){
      for (let c=0;c+len-1<cols;c++){
        let ok = true; let coversHit = false;
        for (let k=0;k<len;k++){
          const cell=grid[r][c+k];
          if (cell==='miss' || cell==='sunk') { ok=false; break; }
          if (cell==='hit') coversHit = true;
        }
        if (!ok) continue;
        // ensure we don't place over isolated hits that contradict orientation
        // (we already check misses and sunk). Also ensure all existing hits are covered or not contradicting
        for (let k=0;k<len;k++) prob[r][c+k]++;
      }
    }
    // vertical placements
    for (let c=0;c<cols;c++){
      for (let r=0;r+len-1<rows;r++){
        let ok = true; let coversHit = false;
        for (let k=0;k<len;k++){
          const cell=grid[r+k][c];
          if (cell==='miss' || cell==='sunk') { ok=false; break; }
          if (cell==='hit') coversHit = true;
        }
        if (!ok) continue;
        for (let k=0;k<len;k++) prob[r+k][c]++;
      }
    }
  }
  return prob;
}

function chooseMaxUnknownCell(prob, grid){
  const rows = prob.length, cols = prob[0].length;
  let best = -1; const bestCells = [];
  for (let r=0;r<rows;r++){
    for (let c=0;c<cols;c++){
      if (grid[r][c]!=='unknown') continue;
      if (prob[r][c] > best){ best = prob[r][c]; bestCells.length=0; bestCells.push([r,c]); }
      else if (prob[r][c]===best){ bestCells.push([r,c]); }
    }
  }
  if (bestCells.length===0) return null;
  return randomChoice(bestCells);
}

module.exports = {
  // difficulty: 'easy' | 'medium' | 'hard'
  chooseShot: function(boardState, difficulty='medium'){
    const rows = boardState.rows || boardState.grid.length;
    const cols = boardState.cols || boardState.grid[0].length;
    const grid = boardState.grid;
    const remainingShips = boardState.remainingShips || [];

    // Easy: random unknown cell
    if (difficulty==='easy'){
      const unknowns=[];
      for (let r=0;r<rows;r++) for (let c=0;c<cols;c++) if (grid[r][c]==='unknown') unknowns.push([r,c]);
      if (unknowns.length===0) return null;
      const [r,c]=randomChoice(unknowns); return {row:r,col:c};
    }

    // Medium: hunt/target
    if (difficulty==='medium'){
      const clusters = findHitClusters(grid);
      // If there is a non-sunk hit cluster, try to target neighbors along orientation
      if (clusters.length>0){
        // pick the cluster with any neighboring unknowns
        clusters.sort((a,b)=>b.length-a.length);
        for (const cluster of clusters){
          const potential = [];
          if (cluster.length===1){
            const [r,c]=cluster[0];
            neighbors(r,c,rows,cols).forEach(([nr,nc])=>{ if (grid[nr][nc]==='unknown') potential.push([nr,nc]); });
          } else {
            // detect orientation
            const [r1,c1]=cluster[0], [r2,c2]=cluster[1];
            const dr = r2-r1, dc = c2-c1;
            // try both directions along dr,dc
            const dirs = [[-dr,-dc],[dr,dc]];
            for (const [drd,dcd] of dirs){
              const ends = cluster.slice().sort((a,b)=> (a[0]*100+a[1]) - (b[0]*100+b[1]));
            }
            // brute force: for each cell in cluster, check neighbors inline and perpendicular
            for (const [r,c] of cluster){
              [[-1,0],[1,0],[0,-1],[0,1]].forEach(([drr,dcc])=>{
                const nr=r+drr, nc=c+dcc;
                if (inBounds(nr,nc,rows,cols) && grid[nr][nc]==='unknown') potential.push([nr,nc]);
              });
            }
          }
          if (potential.length>0){ const [r,c]=randomChoice(potential); return {row:r,col:c}; }
        }
      }
      // else hunt with parity
      const hunt = parityHuntCells(rows,cols,grid,2);
      if (hunt.length>0){ const [r,c]=randomChoice(hunt); return {row:r,col:c}; }
      // fallback random unknown
      const unknowns=[]; for (let r=0;r<rows;r++) for (let c=0;c<cols;c++) if (grid[r][c]==='unknown') unknowns.push([r,c]);
      if (unknowns.length===0) return null; const [r,c]=randomChoice(unknowns); return {row:r,col:c};
    }

    // Hard: probability density
    if (difficulty==='hard'){
      const prob = probabilityMap(rows,cols,grid,remainingShips.length?remainingShips:[5,4,3,3,2]);
      const pick = chooseMaxUnknownCell(prob, grid);
      if (!pick) return null; const [r,c]=pick; return {row:r,col:c};
    }

    // Default to medium
    return module.exports.chooseShot(boardState,'medium');
  }
};
