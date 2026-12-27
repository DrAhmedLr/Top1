import test from 'node:test';
import assert from 'node:assert/strict';
import {activeMetrics,metrics} from './registry';
import {benchmarkGame,metricGameEstimate} from './benchmarkGame';
import {evaluate,valid} from './engine';
import {normalizeMeasurementMetadata} from './measurementMetadata';
const d={age:35,sex:'male' as const};
const metricById=(id:string)=>metrics.find(m=>m.id===id)!;
test('new field tests have game benchmarks while scientific scoring stays unchanged',()=>{
 const base={pushups:25,total_sleep:450},added={pullups:21,sprint_400m:60,dead_hang:120};
 for(const [id,value] of Object.entries(added))assert.equal(valid(metricById(id),value),true);
 assert.equal(benchmarkGame({...base,...added},d).rows.length,5);
 assert.equal(evaluate({...base,...added},d).modelScore,evaluate(base,d).modelScore);
 for(const [id,value] of Object.entries(added)){
  const m=activeMetrics.find(m=>m.id===id)!;
  assert.equal(m.scoringEligible,false);assert.ok(metricGameEstimate(id,value,d)?.top);
  assert.ok(m.proofData.url);assert.match(m.proofData.sampleSize,/not|no /i);
 }
 assert.equal(valid(metricById('pullups'),3.5),false);
 assert.equal(valid(metricById('sprint_400m'),2.5),false);
 assert.equal(valid(metricById('dead_hang'),1201),false);
 assert.equal(valid(metricById('pullups'),0),true);
 assert.equal(valid(metricById('dead_hang'),0),true);
});
test('retired acceleration data remain distinct and new protocols round-trip',()=>{
 assert.equal(metrics.find(m=>m.id==='sprint_10m')?.archived,true);
 assert.equal(valid(metricById('sprint_10m'),2.5),true);
 assert.equal(valid(metricById('sprint_400m'),60),true);
 const details={pullups:{protocol:{id:'strict_pullups_v1'}},dead_hang:{protocol:{id:'bar_dead_hang_v1',equipment:'bar-30mm'}},sprint_400m:{protocol:{id:'sprint400m_standing_manual_v1',equipment:'track-stopwatch'}}};
 assert.deepEqual(normalizeMeasurementMetadata(details),details);
});
