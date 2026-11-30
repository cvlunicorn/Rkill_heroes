// 所罗门：战绩存疑的舰娘。
import { lib, game, ui, get, _status } from '../../../noname.js';

export const suoluomen = {
    shenguizaishi: {
        audio: false,
        fixed: true, charlotte: true, superCharlotte: true, locked: true, nobracket: true,
        trigger: { global: ['roundStart', 'dying'] },
        forced: true,
        marktext: '鬼',
        intro: { name: '鬼神', content: 'mark' },
        content(event, trigger, player) { player.addMark('shenguizaishi', 1); },
        group: 'shenguizaishi_discard',
        subSkill: {
            discard: {
                audio: false,
                fixed: true, charlotte: true, superCharlotte: true,
                enable: 'phaseUse',
                filter(event, player) {
                    return player.countMark('shenguizaishi') > 0 &&
                        game.hasPlayer(target => target.countDiscardableCards(player, 'hej') > 0);
                },
                filterTarget(card, player, target) { return target.countDiscardableCards(player, 'hej') > 0; },
                async content(event, trigger, player) {
                    const target = event.target;
                    const max = player.countMark('shenguizaishi');
                    const choices = Array.from({ length: max }, (_, i) => String(i + 1));
                    const result = await player.chooseControl(choices).set('prompt', '神鬼再世：移除任意数量“鬼神”标记')
                        .set('aiControl', String(Math.min(max, target.countDiscardableCards(player, 'hej'))))
                        .set('ai', () => _status.event.aiControl).forResult();
                    const num = Number(result.control);
                    if (!num || num > player.countMark('shenguizaishi')) return;
                    player.removeMark('shenguizaishi', num);
                    if (target.isIn() && target.countDiscardableCards(player, 'hej')) {
                        await player.discardPlayerCard(target, 'hej', num, true);
                    }
                },
                ai: { order: 9, result: { target: -1 } },
            },
        },
    },
    suoluomenemeng: {
        audio: false,
        limited: true, skillAnimation: true, animationColor: 'thunder',
        trigger: { global: 'phaseZhunbeiBegin' },
        direct: true,
        filter(event, player) {
            return event.player !== player && event.player.isIn() && !player.storage.suoluomenemeng &&
                !player.storage.suoluomenemeng_state;
        },
        async content(event, trigger, player) {
            const target = trigger.player;
            const result = await player.chooseBool('所罗门噩梦：是否与' + get.translation(target) + '进入决战？')
                .set('duelTarget', target)
                .set('ai', (event, player) => get.attitude(player, _status.event.duelTarget) < 0 && player.countMark('shenguizaishi') >= 2).forResult();
            if (!result.bool) return;
            player.logSkill('suoluomenemeng', target);
            player.awakenSkill('suoluomenemeng');
            const tag = 'suoluomenemeng_' + player.playerid;
            const others = game.players.filter(current => current !== player && current !== target);
            game.broadcastAll(function (owner, target, others, tag) {
                owner.storage.suoluomenemeng_state = { target: target.playerid, tag };
                owner.addSkill('suoluomenemeng_state');
                owner.addAdditionalSkill(tag, 'suoluomenemeng_sha');
                target.addAdditionalSkill(tag, 'suoluomenemeng_sha');
                for (const current of others) current.out(tag);
            }, player, target, others, tag);
            const num = player.countMark('shenguizaishi');
            if (num) await player.draw(num);
        },
        subSkill: {
            sha: {
                charlotte: true,
                mark: true, marktext: '噩',
                intro: { content: '所罗门噩梦期间，使用【杀】无次数限制' },
                mod: { cardUsable(card) { if (card.name === 'sha') return Infinity; } },
            },
            state: {
                charlotte: true, forceDie: true, forceOut: true,
                trigger: { global: 'dieBegin', player: 'phaseAfter' },
                forced: true, silent: true, firstDo: true, priority: Infinity,
                filter(event, player) {
                    const state = player.storage.suoluomenemeng_state;
                    return !!state && (event.name === 'phase' || event.player === player || event.player.playerid === state.target);
                },
                async content(event, trigger, player) {
                    // 只撤销本次噩梦的离场来源；保留其他技能施加的修整。
                    function endNightmare(owner, death) {
                        const state = owner.storage.suoluomenemeng_state;
                        if (!state) return;
                        const participants = game.players.concat(game.dead);
                        game.broadcastAll(function (owner, participants, tag) {
                            for (const current of participants) {
                                current.in(tag);
                                current.removeAdditionalSkill(tag);
                            }
                            delete owner.storage.suoluomenemeng_state;
                            owner.removeSkill('suoluomenemeng_state');
                        }, owner, participants, state.tag);
                        const outState = participants.map(current => ({
                            player: current,
                            count: current.outCount,
                            skills: current.outSkills ? current.outSkills.slice() : null,
                            out: current.isOut(),
                        }));
                        game.broadcastAll(function (states) {
                            for (const state of states) {
                                state.player.outCount = state.count;
                                if (state.skills) state.player.outSkills = state.skills.slice();
                                else delete state.player.outSkills;
                                state.player.classList.toggle('out', state.out);
                            }
                        }, outState);
                        if (!death) return;

                        // 只处理到期，不收集或发动被中断阶段的触发技能。
                        function expireInterruptedTempSkills(event, participants) {
                            const names = [event.name + 'After', event.name + 'Cancelled'];
                            const roles = ['player', 'source', 'target', 'global'];
                            for (const current of participants) {
                                const permanent = (current.skills || []).slice();
                                for (const key in current.additionalSkills || {}) {
                                    if (!key.startsWith('hidden:')) permanent.push(...current.additionalSkills[key]);
                                }
                                for (const skill of Object.keys(current.tempSkills || {})) {
                                    if (permanent.includes(skill)) continue;
                                    const expire = current.tempSkills[skill];
                                    const matches = names.some(name => typeof expire === 'function' ? expire(event, current, name) :
                                        expire && typeof expire === 'object' && roles.some(role => {
                                            if (role !== 'global' && current !== event[role]) return false;
                                            return Array.isArray(expire[role]) ? expire[role].includes(name) : expire[role] === name;
                                        }));
                                    if (matches) {
                                        delete current.tempSkills[skill];
                                        current.removeSkill(skill);
                                    }
                                }
                            }
                        }

                        if (owner.isAlive()) owner.restoreSkill('suoluomenemeng');
                        // 死亡本身仍完成移牌/身份处理；截断导致死亡的牌、伤害链及当前回合。
                        // 原生 finish 不会清空 next/after，也不会阻止 End/After，必须一并处理。
                        const ordering = [];
                        const interruptedPhases = [];
                        const interruptedEvents = new Set();
                        let child = death;
                        let current = death.getParent();
                        while (current && current.name && current.name !== 'phaseLoop') {
                            // The child settles only when its own event completes, after die cleanup.
                            child._interruptAwait = true;
                            current._interruptContent = true;
                            interruptedEvents.add(typeof current.toEvent === 'function' ? current.toEvent() : current);
                            if (current.name === 'phase' || lib.phaseName.includes(current.name)) interruptedPhases.push(current);
                            for (const card of current.orderingCards || []) {
                                if (get.position(card, true) === 'o') ordering.add(card);
                            }
                            current.untrigger(true);
                            current.finish();
                            for (const pending of current.next.concat(current.after)) {
                                pending._interruptAwait = true;
                                if (typeof pending.resolve === 'function') pending.resolve(pending.toEvent());
                            }
                            current.next.length = 0;
                            current.after.length = 0;
                            if (current.name === 'phase') {
                                // insertPhase 的额外回合通常挂在 phaseLoop.next 上。
                                const parent = current.getParent();
                                if (parent?.next) {
                                    for (const next of parent.next.slice()) {
                                        if (next.name === 'phase') {
                                            parent.next.remove(next);
                                            if (typeof next.resolve === 'function') next.resolve(next.toEvent());
                                        }
                                    }
                                }
                                break;
                            }
                            child = current;
                            current = current.getParent();
                        }
                        // noOrdering 不登记 orderingCards；只回收直属被截断事件的移牌，避免波及已完成的兄弟事件。
                        for (const move of game.getGlobalHistory('cardMove')) {
                            const parent = move.getParent();
                            const original = typeof parent.toEvent === 'function' ? parent.toEvent() : parent;
                            if (!interruptedEvents.has(original)) continue;
                            for (const card of move.cards || []) {
                                if (get.position(card, true) === 'o') ordering.add(card);
                            }
                        }
                        for (const phase of interruptedPhases) expireInterruptedTempSkills(phase, participants);
                        if (ordering.length) game.cardsDiscard(ordering);
                        game.broadcastAll(function () {
                            if (_status.currentPhase) {
                                _status.currentPhase.classList.remove('glow_phase');
                                delete _status.currentPhase._noSkill;
                            }
                            delete _status.currentPhase;
                        });
                    }

                    if (trigger.name === 'phase') { endNightmare(player); return; }
                    // 死亡可在 dieBegin 被取消：只挂钩，不提前解除或重置。
                    // 首次真实死亡后、模式 dieAfter/checkResult 前同步恢复离场角色。
                    trigger.pushHandler('onDie', (death, option) => {
                        if (option.state === 'end' && death.player.isDead() && player.storage.suoluomenemeng_state) {
                            endNightmare(player, death);
                        }
                    });
                },
            },
        },
    },
    zhengzhen: {
        audio: false,
        trigger: { player: 'damageEnd' },
        getIndex(event) { return event.num; },
        frequent: true,
        async content(event, trigger, player) {
            await player.draw(player.getDamagedHp() + 2);
            if (!player.isIn() || !player.countCards('h')) return;
            const result = await player.chooseCard('h', [0, Infinity], true, '整阵：保留任意张花色各不相同的手牌，弃置其余手牌')
                .set('complexCard', true)
                .set('filterCard', card => !ui.selected.cards.some(selected => get.suit(selected) === get.suit(card)))
                .set('ai', card => get.value(card)).forResult();
            const kept = result.cards || [];
            const discarded = player.getCards('h', card => !kept.includes(card));
            if (discarded.length) await player.discard(discarded);
        },
        ai: { maixie: true, maixie_hp: true, threaten: 1.4 },
    },
    yuyong: {
        audio: false,
        trigger: { player: 'phaseJieshuBegin' },
        round: 1,
        filter() {
            const suits = new Set();
            game.getGlobalHistory('cardMove', event => {
                if (event.name === 'cardsDiscard' || (event.name === 'lose' && event.position === ui.discardPile)) {
                    for (const card of event.cards || []) {
                        const suit = get.suit(card, false);
                        if (lib.suit.includes(suit)) suits.add(suit);
                    }
                }
            });
            return suits.size === 4;
        },
        async content(event, trigger, player) { player.insertPhase('yuyong'); },
        check() { return true; },
    },
    qiangzhao: {
        audio: false,
        trigger: { player: 'damageEnd' },
        filter(event) { return !!event.source && event.source.isIn(); },
        check(event, player) {
            const source = event.source;
            return get.attitude(player, source) * (source.isTurnedOver() ? 1 : -1) > 0;
        },
        logTarget: 'source',
        async content(event, trigger, player) {
            const source = trigger.source;
            await source.turnOver();
            await source.draw();
            if (!source.isIn()) return;
            const phase = trigger.getParent(current => lib.phaseName.includes(current.name));
            if (phase?.name) {
                const stages = source.storage.qiangzhao_effect ||= [];
                if (!stages.includes(phase.name)) stages.push(phase.name);
                source.syncStorage('qiangzhao_effect');
                for (const name of [phase.name + 'After', phase.name + 'Cancelled', 'phaseAfter']) lib.hookmap[name] = true;
                source.addTempSkill('qiangzhao_effect', (event, owner, name) => {
                    const stages = owner.storage.qiangzhao_effect;
                    if (!stages || name === 'phaseAfter') return true;
                    for (let i = stages.length - 1; i >= 0; i--) {
                        if (name === stages[i] + 'After' || name === stages[i] + 'Cancelled') stages.splice(i, 1);
                    }
                    return stages.length === 0;
                });
            }
        },
        subSkill: {
            effect: {
                charlotte: true, mark: true, marktext: '照', onremove: true,
                intro: { content: '本阶段使用牌无距离和次数限制' },
                mod: { targetInRange() { return true; }, cardUsable() { return Infinity; } },
            },
        },
    },
    shide: {
        audio: false,
        zhuanhuanji: true, mark: true, marktext: '☯',
        intro: { content(storage) { return storage ? '阴：弃置一张牌，将指向你的【杀】或【决斗】转移给其他角色。' : '阳：令其他目标弃置一张牌，将其【杀】或【决斗】转移给你。'; } },
        trigger: { global: 'useCardToTarget' },
        direct: true,
        canTransfer(event, target) {
            return target.isIn() && target !== event.player && !event.targets.includes(target) &&
                lib.filter.targetEnabled(event.card, event.player, target);
        },
        filter(event, player) {
            if (!['sha', 'juedou'].includes(event.card.name) || !event.targets.includes(event.target)) return false;
            if (!player.storage.shide) {
                return event.target !== player && event.target.countDiscardableCards(event.target, 'he') > 0 &&
                    lib.skill.shide.canTransfer(event, player);
            }
            return event.target === player && player.countDiscardableCards(player, 'he') > 0 &&
                game.hasPlayer(target => lib.skill.shide.canTransfer(event, target));
        },
        async content(event, trigger, player) {
            let target;
            if (!player.storage.shide) {
                const result = await player.chooseBool('矢的·阳：令' + get.translation(trigger.target) + '弃置一张牌，将' + get.translation(trigger.card) + '转移给你？')
                    .set('shideTrigger', { card: trigger.card, player: trigger.player, target: trigger.target })
                    .set('ai', (event, player) => {
                        const { card, player: source, target } = _status.event.shideTrigger;
                        return get.effect(player, card, source, player) > get.effect(target, card, source, player);
                    }).forResult();
                if (!result.bool) return;
                const discard = await trigger.target.chooseToDiscard('he', 1, true, '矢的：弃置一张牌', 'chooseonly').forResult();
                if (!discard.bool || !discard.cards?.length) return;
                await trigger.target.discard(discard.cards);
                target = player;
            } else {
                const result = await player.chooseCardTarget({
                    prompt: '矢的·阴：弃置一张牌，将' + get.translation(trigger.card) + '转移给一名其他角色',
                    position: 'he', filterCard: lib.filter.cardDiscardable,
                    filterTarget(card, player, target) { return lib.skill.shide.canTransfer(_status.event.shideTrigger, target); },
                    ai1: card => 7 - get.value(card),
                    ai2: target => {
                        const { player, shideTrigger: { card, player: source } } = _status.event;
                        return get.effect(target, card, source, player) - get.effect(player, card, source, player);
                    },
                    shideTrigger: { card: trigger.card, player: trigger.player, targets: trigger.targets },
                }).forResult();
                if (!result.bool) return;
                target = result.targets[0];
                await player.discard(result.cards);
            }
            if (!target.isIn() || !trigger.targets.includes(trigger.target)) return;
            player.logSkill('shide', target === player ? trigger.target : target);
            player.changeZhuanhuanji('shide');
            const use = trigger.getParent();
            use.triggeredTargets2.remove(trigger.target);
            use.targets.remove(trigger.target);
            use.targets.push(target);
        },
    },
    fenggou: {
        audio: false,
        trigger: { target: 'useCardToTargeted' },
        direct: true,
        marktext: '疯',
        intro: { name: '疯狗', content: 'mark' },
        filter(event, player) {
            const used = player.storage.fenggouRound === game.roundNumber ? player.storage.fenggouUsed || 0 : 0;
            return event.player !== player && used < Math.max(1, player.countMark('fenggou')) &&
                game.hasPlayer(current => current !== player && current.isIn());
        },
        // 比较换座前后、当前自然回合结束至本轮轮界之间的行动数。
        turnValue(player, target) {
            const active = _status.currentPhase;
            if (!active || !active.isIn()) return 0;
            const phase = _status.event?.getParent?.('phase');
            if (phase?.skill) return 0;
            const seat = current => current.getSeatNum();
            const afterSeat = current => current === player ? seat(target) : current === target ? seat(player) : seat(current);
            let value = 0;
            for (const current of game.players) {
                if (current === active || !current.isIn()) continue;
                const delta = Number(afterSeat(current) > afterSeat(active)) - Number(seat(current) > seat(active));
                const weight = current.isTurnedOver() ? 0.25 : 1;
                value += delta * Math.max(-1, Math.min(1, get.attitude(player, current) / 5)) * weight;
            }
            return value * 3;
        },
        swapValue(player, target) {
            // 特殊座次规则下不以普通座次近似射程和行动顺序。
            if (game.chess || game.players.some(current => current.isMin(true) || current.hasSkill('undist') ||
                current.hasSkillTag('left_hand') || current.hasSkillTag('right_hand'))) return 0;
            let score = lib.skill.fenggou.turnValue(player, target);
            const range = player.getAttackRange();
            for (const current of game.players) {
                if (current === player || current === target || !current.isIn() || get.attitude(player, current) >= 0) continue;
                const before = get.distance(player, current, 'pure');
                const after = get.distance(target, current, 'pure');
                score += Number(after <= range) - Number(before <= range);
                const enemyRange = current.getAttackRange();
                score -= 0.5 * (Number(after <= enemyRange) - Number(before <= enemyRange));
            }
            return score;
        },
        ai: {
            effect: {
                target(card, source, target) {
                    if (source !== _status.currentPhase || source === target || get.attitude(target, source) <= 0 ||
                        !lib.skill.fenggou.filter({ player: source }, target)) return;
                    // 保留牌本身的伤害/消耗估值，只叠加可兑现的换座收益。
                    const value = Math.max(0, ...game.players.filter(current => current !== target && current.isIn())
                        .map(current => lib.skill.fenggou.swapValue(target, current)));
                    if (value > 0) return [1, value];
                },
            },
        },
        async content(event, trigger, player) {
            const result = await player.chooseTarget('疯狗：选择一名其他角色交换座位',
                (card, player, target) => target !== player && target.isIn())
                .set('ai', target => lib.skill.fenggou.swapValue(_status.event.player, target)).forResult();
            if (!result.bool) return;
            if (player.storage.fenggouRound !== game.roundNumber) {
                player.storage.fenggouRound = game.roundNumber;
                player.storage.fenggouUsed = 0;
            }
            player.storage.fenggouUsed++;
            player.logSkill('fenggou', result.targets);
            game.swapSeat(player, result.targets[0]);
        },
    },
    baleite: {
        audio: false,
        fixed: true,
        charlotte: true,
        superCharlotte: true,
        locked: true,
        nobracket: true,
        trigger: { player: 'damageBegin4' },
        direct: true,
        async content(event, trigger, player) {
            const result = await player.chooseBool('巴雷特：是否获得1个“疯狗”标记并防止此伤害？')
                .set('ai', (event, player) => player.maxHp > 1).forResult();
            if (!result.bool) return;
            player.logSkill('baleite');
            player.addMark('fenggou', 1);
            trigger.cancel();
            await player.loseMaxHp();
        },
        mod: {
            maxHandcard(player, num) {
                return num + player.countMark('fenggou');
            },
        },
        group: 'baleite_start',
        subSkill: {
            start: {
                fixed: true,
                charlotte: true,
                superCharlotte: true,
                trigger: { global: ['gameStart', 'phaseBefore'] },
                forced: true,
                silent: true,
                firstDo: true,
                filter(event, player) {
                    return !player.storage.baleiteStarted && (event.name !== 'phase' || game.phaseNumber === 0);
                },
                async content(event, trigger, player) {
                    player.storage.baleiteStarted = true;
                    player.addMark('fenggou', 1);
                    await player.loseMaxHp();
                },
            },
        },
    },
    suoluomenmoshu: {
        audio: false,
        // 旧引擎没有“持恒技”字段；使用其原生的不可移除、免封锁标志。
        fixed: true,
        charlotte: true,
        superCharlotte: true,
        locked: true,
        nobracket: true,
        trigger: { global: 'phaseEnd' },
        direct: true,
        filter(event, player) {
            return event.player !== player && player.countMark('kuangquan') === 0;
        },
        async content(event, trigger, player) {
            const x = (player.storage.suoluomenmoshuRound === game.roundNumber ? player.storage.suoluomenmoshuCount || 0 : 0) + 1;
            const choices = [
                ['draw', '① ' + (player.hasJudge('bingliang') ? '弃置兵粮寸断' : '执行摸牌阶段') + '，获得' + x + '个狂犬'],
                ['use', '② ' + (player.hasJudge('lebu') ? '弃置乐不思蜀' : '执行出牌阶段') + '，获得' + x + '个狂犬'],
                ['discard', '③ ' + (player.hasJudge('shandian') ? '进行闪电判定，移除3个狂犬' : '执行弃牌阶段，移除1个狂犬')],
            ];
            const result = await player.chooseButton([
                '所罗门魔术：选择任意项，获得按①②③执行的一个额外回合（X=' + x + '）',
                [choices, 'textbutton'],
            ]).set('selectButton', [1, 3]).set('ai', button => {
                const p = _status.event.player;
                if (button.link === 'discard') return p.hasJudge('shandian') ? (p.hp > 3 ? 2 : -1) : 3;
                if (button.link === 'draw') return 2;
                if (p.hasJudge('lebu')) return 1;
                return p.countCards('h', card => p.hasUseTarget(card)) > 0 || ui.selected.buttons.some(b => b.link === 'draw') ? 1 : -1;
            }).forResult();
            if (!result.bool) return;
            player.storage.suoluomenmoshuRound = game.roundNumber;
            player.storage.suoluomenmoshuCount = x;
            player.logSkill('suoluomenmoshu');
            // 一次多选只计一次发动；在当前角色整个回合结束后执行一个原生额外回合。
            const extra = player.insertPhase('suoluomenmoshu');
            extra.phaseList = ['draw', 'use', 'discard'].filter(choice => result.links.includes(choice))
                .map(choice => ({ draw: 'phaseDraw', use: 'phaseUse', discard: 'phaseDiscard' }[choice] + '|suoluomenmoshu'));
            extra.suoluomenmoshuX = x;
        },
        group: ['suoluomenmoshu_skip', 'suoluomenmoshu_settle', 'suoluomenmoshu_stages'],
        subSkill: {
            skip: {
                charlotte: true,
                fixed: true,
                superCharlotte: true,
                // 轮数和历史已初始化，阶段尚未执行；不跳过有技能来源的额外回合。
                trigger: { player: 'phaseBeforeEnd' },
                forced: true,
                silent: true,
                firstDo: true,
                priority: Infinity,
                filter(event) { return !event.skill; },
                content(event, trigger, player) {
                    trigger.cancel();
                    player.phaseSkipped = true;
                    for (const current of game.players.concat(game.dead)) {
                        current.getHistory().isSkipped = true;
                        current.getStat().isSkipped = true;
                    }
                },
            },
            settle: {
                charlotte: true,
                fixed: true,
                superCharlotte: true,
                trigger: { player: ['phaseChange', 'phaseEnd'] },
                forced: true,
                silent: true,
                firstDo: true,
                priority: Infinity,
                filter(event) { return event.skill === 'suoluomenmoshu' && !!event.suoluomenmoshuPending; },
                content(event, trigger, player) {
                    const pending = trigger.suoluomenmoshuPending;
                    delete trigger.suoluomenmoshuPending;
                    if (player.isIn()) {
                        if (pending === 'phaseDiscard') player.removeMark('kuangquan', Math.min(1, player.countMark('kuangquan')));
                        else player.addMark('kuangquan', trigger.suoluomenmoshuX);
                    }
                },
            },
            stages: {
                charlotte: true,
                fixed: true,
                superCharlotte: true,
                trigger: { player: 'phaseChange' },
                forced: true,
                silent: true,
                lastDo: true,
                priority: -Infinity,
                filter(event) { return event.skill === 'suoluomenmoshu' && typeof event.suoluomenmoshuX === 'number'; },
                async content(event, trigger, player) {
                    // 替代项在原来的阶段位置结算并移除该项；真正的阶段由原生 phase 调度。
                    while (player.isIn() && trigger.num < trigger.phaseList.length) {
                        const [stage, reason] = trigger.phaseList[trigger.num].split('|');
                        if (reason !== 'suoluomenmoshu') return;
                        const name = { phaseDraw: 'bingliang', phaseUse: 'lebu', phaseDiscard: 'shandian' }[stage];
                        const judges = player.getCards('j', card => (card.viewAs || card.name) === name);
                        if (!judges.length) {
                            trigger.suoluomenmoshuPending = stage;
                            return;
                        }
                        trigger.phaseList.splice(trigger.num, 1);
                        if (stage === 'phaseDiscard') {
                            const card = judges[0];
                            await player.lose(card, ui.ordering, 'visible');
                            player.$phaseJudge(card);
                            const judged = await player.judge(card).set('type', 'phase').forResult();
                            const effect = game.createEvent('shandian');
                            effect.player = player;
                            effect.cards = [card];
                            effect.card = get.autoViewAs({ name: 'shandian' }, [card]);
                            effect._result = judged;
                            effect.setContent(lib.card.shandian.effect);
                            await effect;
                            if (player.isIn()) player.removeMark('kuangquan', Math.min(3, player.countMark('kuangquan')));
                        } else {
                            await player.loseToDiscardpile(judges);
                            if (player.isIn()) player.addMark('kuangquan', trigger.suoluomenmoshuX);
                        }
                    }
                },
            },
        },
    },
    kuangquan: {
        audio: false,
        locked: true,
        trigger: { source: 'damageSource' },
        direct: true,
        marktext: '犬',
        intro: { name: '狂犬', content: 'mark' },
        filter(event, player) {
            return event.num > 0 && player.countMark('kuangquan') > 0;
        },
        async content(event, trigger, player) {
            const num = Math.min(trigger.num, player.countMark('kuangquan'));
            const result = await player.chooseBool('狂犬：是否移除' + num + '个“狂犬”标记？')
                .set('ai', () => true).forResult();
            if (result.bool) {
                player.logSkill('kuangquan');
                player.removeMark('kuangquan', num);
            }
        },
        group: 'kuangquan_round',
        subSkill: {
            round: {
                trigger: { global: 'phaseBefore' },
                forced: true,
                firstDo: true,
                priority: Infinity,
                // 本版本只有 roundStart。在下一自然回合的轮界、任何回合开始效果前结清上一轮。
                // 与引擎 phase 的轮界条件一致；不计带 skill 的额外回合，也不在游戏首轮扣血。
                filter(event, player) {
                    if (!player.countMark('kuangquan') || !game.roundNumber || event.skill) return false;
                    if (_status.isRoundFilter) return !!_status.isRoundFilter(event, event.player);
                    if (_status.seatNumSettled) {
                        const seat = event.player.getSeatNum();
                        return !!_status.roundSkipped || (seat !== 0 &&
                            (get.itemtype(_status.lastPhasedPlayer) !== 'player' || seat < _status.lastPhasedPlayer.getSeatNum()));
                    }
                    return !!_status.roundSkipped || event.player === _status.roundStart;
                },
                async content(event, trigger, player) {
                    const num = player.countMark('kuangquan');
                    player.removeMark('kuangquan', num);
                    if (num > 0) await player.damage(num, 'nosource');
                },
            },
        },
    },
};
