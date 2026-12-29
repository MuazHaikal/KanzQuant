import test from "node:test";
import assert from "node:assert/strict";
import { initialState, nextDay, stepPaper } from "../src/lib/strategies/paper-demo.ts";
test("valid capital and integer cents",()=>{for(const value of [99,100001,1.2,NaN,Infinity])assert.throws(()=>initialState(value));assert.equal(initialState(1000).cash,100000)});
test("daily deterministic idempotent and monotonic",()=>{const s=initialState(1000);const a=stepPaper(s,"2026-12-29");assert.deepEqual(a,stepPaper(s,"2026-12-29"));assert.equal(stepPaper(a,"2026-12-29"),a);assert.equal(stepPaper(a,"2026-12-28"),a);assert.equal(s.fills.length,0);assert.throws(()=>stepPaper(s,"2026-02-30"))});
test("bounded ledger, no borrowed cash, no real symbols",()=>{let s=initialState(1000),day="2026-01-01";for(let i=0;i<730;i++){s=stepPaper(s,day);assert(s.cash>=0);assert(s.nav>=0);assert(s.fills.length<=30);assert(s.fills.every(f=>/^DEMO-[ABC]$/.test(f.asset)&&f.price>0&&f.qty>0&&f.fee>=100));day=nextDay(day)}assert(s.fillCount>30)});
test("UTC calendar rollover",()=>assert.equal(nextDay("2026-12-31"),"2027-01-01"));
