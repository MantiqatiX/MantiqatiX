import assert from "node:assert/strict";
import test from "node:test";
import { parseBusinessAdminCommand } from "./commands.mjs";

const id="703f4526-3292-43b4-b83b-3e0d9355704c";

test("accepts a bounded business rename and trims the name",()=>{
  assert.deepEqual(parseBusinessAdminCommand({businessId:id,businessAction:"update",name:"  نشاط تجاري  "}),
    {ok:true,value:{businessId:id,businessAction:"UPDATE",name:"نشاط تجاري"}});
});

test("accepts only the two audited lifecycle transitions without a name",()=>{
  for(const businessAction of ["DEACTIVATE","RESTORE"])
    assert.deepEqual(parseBusinessAdminCommand({businessId:id,businessAction}),
      {ok:true,value:{businessId:id,businessAction,name:null}});
});

test("rejects malformed business identifiers and unknown actions",()=>{
  assert.equal(parseBusinessAdminCommand({businessId:"AUTO-ID",businessAction:"UPDATE",name:"Valid"}).error,"INVALID_BUSINESS_ID");
  assert.equal(parseBusinessAdminCommand({businessId:id,businessAction:"DELETE"}).error,"INVALID_BUSINESS_ACTION");
});

test("rejects empty, oversized and control-character business names",()=>{
  assert.equal(parseBusinessAdminCommand({businessId:id,businessAction:"UPDATE",name:" "}).error,"INVALID_BUSINESS_NAME");
  assert.equal(parseBusinessAdminCommand({businessId:id,businessAction:"UPDATE",name:"x".repeat(121)}).error,"INVALID_BUSINESS_NAME");
  assert.equal(parseBusinessAdminCommand({businessId:id,businessAction:"UPDATE",name:"Bad\nName"}).error,"INVALID_BUSINESS_NAME");
});

test("rejects non-object request bodies",()=>{
  assert.equal(parseBusinessAdminCommand(null).error,"INVALID_BODY");
  assert.equal(parseBusinessAdminCommand([]).error,"INVALID_BODY");
});
