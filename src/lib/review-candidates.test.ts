import assert from "node:assert/strict";
import { reviewCandidates, type ReviewRow } from "./review-candidates.ts";

const a: ReviewRow = Object.freeze({
  id:"row-a", user_id:"owner-a", account_id:"wallet-a", currency:"EUR",
  date:"2040-02-28", amount:6.35, ignored:false, pending:false
});
const b = {...a, id:"row-b", date:"2040-03-02"};
assert.deepEqual(reviewCandidates([b,a,a],"owner-a"), {
  pairs:[{first:"row-a",second:"row-b",daysApart:3}], truncated:false
});
const other: Partial<ReviewRow>[] = [
  {currency:"CAD"}, {date:"2040-03-03"}, {amount:-6.35}, {amount:6.36},
  {account_id:"wallet-b"}, {user_id:"owner-b"}, {ignored:true}, {pending:true},
  {date:"2040-02-30"}, {amount:Number.NaN}, {amount:0}, {currency:""}, {id:""}
];
for (const change of other) {
  assert.deepEqual(reviewCandidates([a,{...b,...change}],"owner-a").pairs,[]);
}
assert.equal(reviewCandidates([a,b],"owner-b").pairs.length,0);
assert.throws(()=>reviewCandidates([a,b],""));
assert.throws(()=>reviewCandidates([a,b],"owner-a",0));
const c = {...a,id:"row-c"};
assert.equal(reviewCandidates([a,b,c],"owner-a").pairs.length,3);
assert.deepEqual(reviewCandidates([a,c,b],"owner-a",1),{
  pairs:[{first:"row-a",second:"row-c",daysApart:0}], truncated:true
});
console.log("review candidates ok");
