import assert from "node:assert/strict";
import { overviewTrend, plotAmounts } from "./overview-trend.ts";
const points = [
  {day:"2040-03-01",spend:1.5}, {day:"2040-03-03",spend:6},
  {day:"2040-03-04",spend:99}, {day:"2040-02-02",spend:3},
  {day:"2040-02-29",spend:5},
];
const a = overviewTrend(points,"2040-03-03");
assert.deepEqual(a,{current:[1.5,0,6],previous:[0,3,0]});
assert.deepEqual(plotAmounts(a.current,true),[1.5,1.5,7.5]);
assert.deepEqual(plotAmounts(a.current,false),[1.5,0,6]);
assert.equal(overviewTrend(points,"2040-03-31").previous.length,29);
assert.equal(overviewTrend([{day:"2041-02-28",spend:4}],"2041-03-31").previous.length,28);
assert.deepEqual(overviewTrend([{day:"2039-12-01",spend:6}],"2040-01-01"),{current:[],previous:[6]});
assert.deepEqual(overviewTrend([], "2040-04-19"),{current:[],previous:[]});
assert.throws(() => overviewTrend([], "2040-02-30"));
console.log("overview trend ok");
