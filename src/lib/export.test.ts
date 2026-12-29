import assert from "node:assert/strict";
import { cell, toCsv, type ExportRow } from "./export.ts";

// Invented rows only.
const base: ExportRow = {
  date: "2040-03-03", amount: 6.35, name: "Sample cafe", merchant_name: null, custom_name: null, currency: null, note: null,
  ignored: false, pending: false, manual: true, category: { label: "Dining" }, account: { name: "Demo checking", custom_name: null },
};

assert.equal(cell('a "b", c'), '"a ""b"", c"');
assert.equal(cell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
assert.equal(cell("-12"), "'-12");
assert.equal(cell(-12), "-12"); // numbers are never prefixed
assert.equal(cell(null), "");

const csv = toCsv([base, { ...base, amount: "-203.66", custom_name: "Demo refund", currency: "eur", ignored: true, manual: false, account: { name: "x", custom_name: "Demo card" } }], "USD");
const lines = csv.trimEnd().split("\r\n");
assert.equal(lines[0], "Date,Description,Merchant,Amount (positive = money out),Currency,Category,Account,Note,Source,Status");
assert.equal(lines[1], "2040-03-03,Sample cafe,,6.35,USD,Dining,Demo checking,,Manual or imported,Posted");
assert.equal(lines[2], "2040-03-03,Demo refund,,-203.66,EUR,Dining,Demo card,,Linked bank,Hidden");
assert.equal(toCsv([], "USD").trimEnd().split("\r\n").length, 1);

console.log("export ok");
