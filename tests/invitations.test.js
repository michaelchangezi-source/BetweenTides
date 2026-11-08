import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeInvitations,saveInvitation,invitationFor} from '../island-invitations.js';
import {freshState,parseState} from '../island-state.js';
test('custom invitation text and activity persist independently in story and free saves',()=>{
 const story=freshState('story'),free=freshState('free'),value={partner:'Karina',activity:'night',line:'今晚想和妳多相處一會。',reply:'好，我們慢慢來。'};free.invitationDialogues=saveInvitation(free.invitationDialogues,value);
 const loaded=parseState(JSON.stringify(free));assert.deepEqual(invitationFor(loaded.invitationDialogues,'Karina','night'),value);assert.deepEqual(story.invitationDialogues,[]);
 const replacement={...value,line:'一起看海，好嗎？'};assert.equal(saveInvitation(loaded.invitationDialogues,replacement).length,1);
});
test('invitation import limits targets, activities and text without treating markup as executable content',()=>{
 const text='<img src=x onerror=alert(1)>',valid={partner:'Karina',activity:'wash',line:text,reply:'可以。'};
 assert.deepEqual(normalizeInvitations([valid,{...valid,partner:'Unknown'},{...valid,activity:'javascript'},{...valid,line:''}]),[valid]);
 assert.equal(normalizeInvitations([{...valid,line:'x'.repeat(400)}])[0].line.length,180);
 const old=freshState();delete old.invitationDialogues;assert.deepEqual(parseState(old).invitationDialogues,[]);
});
