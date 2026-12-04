import {test} from "node:test";
import assert from "node:assert/strict";
import {profileOnLogin, roles} from "../backend/functions/user-profile.mjs";

test("初回ログインは認証されたUIDと表示名を保存しguestから開始する",()=>{
  const timestamp = Symbol("serverTimestamp");
  assert.deepEqual(roles,["admin","cast","guest"]);
  const profile = profileOnLogin("uid1","佐藤",undefined,timestamp);
  assert.deepEqual(profile,{uid:"uid1",displayName:"佐藤",role:"guest",createdAt:timestamp,updatedAt:timestamp,gate:false});
});
test("再ログインは権限と作成日時を変更しない",()=>{
  for(const role of roles){
    const patch=profileOnLogin("uid1","新しい名前",{role,createdAt:1},2);
    assert.deepEqual(patch,{uid:"uid1",displayName:"新しい名前",updatedAt:2});
  }
});
test("旧運営ロールをcastに移行し、旧ドキュメントの作成日時を補う",()=>{
  for(const role of ["staff","facility_manager"]){
    const patch=profileOnLogin("uid1",null,{role,name:"担当者"},20,10);
    assert.equal(patch.role,"cast");
    assert.equal(patch.facilityManager,role==="facility_manager");
    assert.equal(patch.createdAt,10);
    assert.equal(patch.displayName,"担当者");
  }
});
