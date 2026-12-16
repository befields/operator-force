import { test, expect } from '@playwright/test';
import { WingmanRules, WINGMAN } from '../../src/game/kits/wingmanRules';
import { PodRules, POD, attachSide } from '../../src/game/kits/podRules';

test.describe('Wingman kit rules', () => {
  test('helpers max 4, shot max 4, extra P is bonus', () => {
    const r = new WingmanRules();
    for (let i = 0; i < 6; i++) r.collectP();
    expect(r.helpers).toBe(WINGMAN.MAX_HELPERS); expect(r.shot).toBe(WINGMAN.MAX_SHOT); expect(r.collectP()).toBe('bonus');
  });
  test('charge needs a helper', () => {
    const r = new WingmanRules(); r.addCharge(1); expect(r.charge).toBe(0); expect(r.beamReady()).toBe(false);
    r.collectP(); r.addCharge(1); expect(r.beamReady()).toBe(true); expect(r.fireBeam()).toBe(true); expect(r.charge).toBe(0);
  });
  test('P scatter on death', () => {
    const r = new WingmanRules(); r.collectP(); r.collectP(); r.collectP();
    expect(r.onDeath()).toBe(3); expect(r.helpers).toBe(0); expect(r.shot).toBe(3);
  });
  test('Playbook Strike: 2 per life, max 5, booth auto-bomb once per life', () => {
    const r = new WingmanRules(); for (let i = 0; i < 9; i++) r.collectB(); expect(r.bombs).toBe(WINGMAN.MAX_BOMBS);
    expect(r.tryAutoBomb(true)).toBe(true); expect(r.tryAutoBomb(true)).toBe(false); r.onDeath(); expect(r.tryAutoBomb(true)).toBe(true);
  });
});

test.describe('Pod kit rules', () => {
  test('levels 1 to 3, then colour switching', () => {
    const r = new PodRules();
    expect(r.collectCrystal('red')).toBe('summon'); expect(r.level).toBe(1);
    expect(r.collectCrystal('blue')).toBe('level'); expect(r.collectCrystal('gold')).toBe('level'); expect(r.level).toBe(POD.MAX_LEVEL);
    expect(r.collectCrystal('gold')).toBe('max'); expect(r.collectCrystal('red')).toBe('color'); expect(r.crystal).toBe('red'); expect(r.level).toBe(3);
  });
  test('lasers paused during charge, missiles fire during charge', () => {
    const r = new PodRules(); r.collectCrystal('red'); r.collectCrystal('red'); r.collectMissile();
    expect(r.lasersFire(true, false)).toBe(true); expect(r.lasersFire(true, true)).toBe(false); expect(r.lasersFire(false, false)).toBe(false);
    expect(r.missilesFire(false, true)).toBe(true); expect(r.missilesFire(true, false)).toBe(true); expect(r.missilesFire(false, false)).toBe(false);
  });
  test('max 2 bits, speed 4, missile once', () => {
    const r = new PodRules(); expect([r.collectBit(), r.collectBit(), r.collectBit()]).toEqual([true, true, false]);
    for (let i = 0; i < 6; i++) r.collectSpeed(); expect(r.speed).toBe(POD.MAX_SPEED);
    expect(r.collectMissile()).toBe(true); expect(r.collectMissile()).toBe(false);
  });
  test('attach side logic (front/back by touch side, any scroll direction)', () => {
    expect(attachSide(1, 0, 1, 0)).toBe(1); expect(attachSide(-1, 0, 1, 0)).toBe(-1);
    expect(attachSide(0, 1, 0, 1)).toBe(1); expect(attachSide(0, -0.2, 0, 1)).toBe(-1);
  });
  test('charge levels and death', () => {
    const r = new PodRules(); r.addCharge(POD.CHARGE_S * 0.6); expect(r.chargeLevel()).toBe(1); r.addCharge(10); expect(r.releaseCharge()).toBe(2); expect(r.charge).toBe(0);
    r.collectCrystal('red'); r.collectCrystal('red'); r.collectBit(); r.collectMissile(); r.onDeath();
    expect(r.level).toBe(1); expect(r.bits).toBe(0); expect(r.missile).toBe(true);
  });
});

import { MeterRules, METER, FULLSTACK_SLOTS } from '../../src/game/kits/meterRules';
import { UptimeRules, UPTIME, powNext, powWeapon } from '../../src/game/kits/uptimeRules';

test.describe('Meter kit rules', () => {
  test('capsules advance the highlight one slot and wrap', () => {
    const m = new MeterRules();
    expect(m.highlighted).toBe(null);
    m.collectCapsule(); expect(m.highlighted).toBe('speed');
    m.collectCapsule(); expect(m.highlighted).toBe('missile');
    for (let i = 0; i < 4; i++) m.collectCapsule();
    expect(m.highlighted).toBe('shield');
    m.collectCapsule(); expect(m.highlighted).toBe('speed');
  });
  test('B buys the highlighted slot and resets the highlight; maxed slots are not bought', () => {
    const m = new MeterRules();
    expect(m.buy()).toBe(null);
    m.collectCapsule(); expect(m.buy()).toBe('speed'); expect(m.speed).toBe(1); expect(m.cursor).toBe(-1);
    for (let i = 0; i < 3; i++) { m.collectCapsule(); m.buy(); }
    expect(m.speed).toBe(METER.MAX_SPEED);
    m.collectCapsule(); expect(m.buy()).toBe(null); expect(m.highlighted).toBe('speed');
    m.collectCapsule(); expect(m.buy()).toBe('missile'); expect(m.missile).toBe(true);
  });
  test('RIPPLE and LASER are mutually exclusive', () => {
    const m = new MeterRules();
    m.cursor = 2; expect(m.buy()).toBe('ripple'); expect(m.main).toBe('ripple');
    m.cursor = 3; expect(m.buy()).toBe('laser'); expect(m.main).toBe('laser'); expect(m.level('ripple')).toBe(0);
    m.cursor = 3; expect(m.buy()).toBe(null);
    m.cursor = 2; expect(m.buy()).toBe('ripple'); expect(m.level('laser')).toBe(0);
  });
  test('replicas cap at 3, shield absorbs 8 hits then breaks', () => {
    const m = new MeterRules();
    for (let i = 0; i < 5; i++) { m.cursor = 4; m.buy(); }
    expect(m.replicas).toBe(METER.MAX_REPLICA);
    m.cursor = 5; expect(m.buy()).toBe('shield');
    let n = 0; while (m.absorb()) n++;
    expect(n).toBe(METER.SHIELD_HITS); expect(m.shield).toBe(0);
    m.cursor = 5; expect(m.buy()).toBe('shield');
  });
  test('auto-pick buys in a sensible order when the highlight reaches the target', () => {
    const m = new MeterRules(); const bought: string[] = [];
    for (let i = 0; i < 40; i++) { const b = m.collectCapsule(true); if (b) bought.push(b); }
    expect(bought.slice(0, 5)).toEqual(['speed', 'missile', 'laser', 'replica', 'shield']);
    expect(bought).not.toContain('ripple');
  });
  test('death keeps one SPEED level and drops 2 capsules', () => {
    const m = new MeterRules(); m.speed = 3; m.missile = true; m.main = 'laser'; m.replicas = 2; m.shield = 4;
    expect(m.onDeath()).toBe(2);
    expect([m.speed, m.missile, m.main, m.replicas, m.shield]).toEqual([1, false, 'pea', 0, 0]);
  });
  test('Full Stack meter has no MISSILE slot', () => {
    const m = new MeterRules(FULLSTACK_SLOTS); m.collectCapsule(); m.collectCapsule();
    expect(m.highlighted).toBe('ripple');
  });
});

test.describe('Uptime kit rules', () => {
  test('POW cycles Shotgun, 3-Way, Auto, Shell; Uptime Tank after 3 full cycles', () => {
    let st = { state: 0, cycles: 0 }; const seen: (string | null)[] = [];
    for (let i = 0; i < 4; i++) { st = powNext(st.state, st.cycles); seen.push(powWeapon(st.state)); }
    expect(seen).toEqual(['shotgun', 'threeway', 'auto', 'shell']);
    st = powNext(st.state, st.cycles); expect(powWeapon(st.state)).toBe('shotgun'); expect(st.cycles).toBe(1);
    for (let i = 0; i < 3; i++) st = powNext(st.state, st.cycles);
    st = powNext(st.state, st.cycles); expect(st.cycles).toBe(2); expect(st.state).toBe(1);
    for (let i = 0; i < 3; i++) st = powNext(st.state, st.cycles);
    st = powNext(st.state, st.cycles); expect(st.state).toBe(UPTIME.TANK_STATE);
    expect(powNext(st.state, st.cycles).state).toBe(UPTIME.TANK_STATE);
  });
  test('POW restores 8, Tank restores 24, capped at 100', () => {
    const u = new UptimeRules(); u.uptime = 50;
    expect(u.collect(0)).toBe('pow'); expect(u.uptime).toBe(58);
    expect(u.collect(UPTIME.TANK_STATE)).toBe('tank'); expect(u.uptime).toBe(82);
    u.collect(UPTIME.TANK_STATE); expect(u.uptime).toBe(100);
  });
  test('weapons are timed; same weapon extends up to 64 s, then reverts to twin guns', () => {
    const u = new UptimeRules();
    expect(u.collect(1)).toBe('shotgun'); expect(u.timer).toBe(20);
    expect(u.collect(1)).toBe('extend'); expect(u.timer).toBe(40); expect(u.power).toBe(2);
    u.collect(1); u.collect(1); expect(u.timer).toBe(UPTIME.WEAPON_MAX_S);
    expect(u.collect(3)).toBe('auto'); expect(u.timer).toBe(20); expect(u.power).toBe(1);
    u.uptime = 100; u.tick(20.01); expect(u.weapon).toBe('twin');
  });
  test('Playbook Strike costs 8 uptime and needs more than 8', () => {
    const u = new UptimeRules(); u.uptime = 20;
    expect(u.useBomb()).toBe(true); expect(u.uptime).toBe(12);
    expect(u.useBomb()).toBe(true); expect(u.uptime).toBe(4);
    expect(u.useBomb()).toBe(false); expect(u.uptime).toBe(4);
  });
  test('two failover loops per stage', () => {
    const u = new UptimeRules();
    expect(u.useLoop()).toBe(true); expect(u.useLoop()).toBe(true); expect(u.useLoop()).toBe(false);
    u.newStage(); expect(u.loops).toBe(UPTIME.LOOPS);
  });
  test('hits and drain empty the bar; credit lost refills (50 in Booth)', () => {
    const u = new UptimeRules(); let out = false; for (let i = 0; i < 20 && !out; i++) out = u.hit();
    expect(out).toBe(true); u.onCreditLost(); expect(u.uptime).toBe(100);
    const b = new UptimeRules(true); b.uptime = 1; expect(b.tick(5)).toBe(true); b.onCreditLost(); expect(b.uptime).toBe(UPTIME.BOOTH_RESPAWN);
  });
  test('side fighters take 3 hits each', () => {
    const u = new UptimeRules(); u.collectSides(); expect(u.sideCount).toBe(2);
    for (let i = 0; i < 3; i++) u.hitSide(0);
    expect(u.sideCount).toBe(1);
  });
});
